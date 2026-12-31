import {
  api,
  type ActionRequest,
  beginPaymentFlow,
  endPaymentFlow,
  getPaymentFlowId,
  trackPaymentClientEvent,
} from '@/site/shared/api/client';
import { getDeliveryCoordinates } from '@/site/shared/lib/streetAddress';
import { newOrderPaymentError } from '@/site/shared/lib/cartPaymentOptions';
import { cartTotal } from './cartTotals';
import { paidCartKey } from '@/site/shared/lib/paidOrderConfirmation';
import { getVisitIds } from '@/site/shared/analytics/umami';
import { trackCheckoutStep } from '@/site/shared/analytics/checkoutSteps';
import { claimOrderEvent } from '@/site/shared/analytics/orderEvent';
import { checkoutIdFor } from '@/site/shared/lib/checkoutIdentity';
import { getRecommendationExperiment } from '@/site/shared/lib/recommendations';
import {
  getLocalStorageJson,
  removeLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import {
  clearPendingSbpOrder,
  savePendingSbpOrder,
  sbpConfirmationUrl,
} from '@/site/shared/lib/sbpPayment';
import {
  CARD_SCRIPT_TIMEOUT_MS,
  CHECKOUT_WIDGET_SCRIPT_CONTEXT,
  ensureYooMoneyCheckoutWidget,
} from '@/site/shared/lib/checkoutWidgetLoader';
import {
  cardCheckoutFingerprint,
  readCardCheckoutRequest,
  saveCardCheckoutRequest,
  clearCardCheckoutRequest,
  hostedCardConfirmationUrl,
} from '@/site/shared/lib/cardCheckout';
import type { PaymentContext } from './contracts';
import type { CartContext, CartState, StoredCart } from './cart';

export function createCartCheckout({ set, get, stores }: CartContext) {
  return {
    // создание заказа
    createOrder: async (token, city_id, funcClose, options = {}) => {
      if (token && get().orderCreationInFlight?.token === token)
        return 'nothing';
      if (!token || token?.length == 0) {
        stores.header.getState().setActiveModalAuth(true);

        set({ DBClick: false });

        return;
      }
      if (
        String(get().typePay?.id || '').toLowerCase() === 'online' &&
        (stores.header.getState().token !== token ||
          stores.cities.getState().thisCity !== city_id)
      )
        return 'nothing';

      // =========================================================
      // NEW (Шаг 4): страховка от “старого оформления”
      // Если корзина НЕ обновлялась > 3 дней (или updatedAt отсутствует),
      // то сбрасываем оформление и НЕ создаём заказ.
      // =========================================================
      try {
        if (typeof window !== 'undefined') {
          const TTL_MS = 3 * 24 * 60 * 60 * 1000;

          const cartLs = getLocalStorageJson<StoredCart>('setCart');
          const updatedAt = Number(cartLs?.updatedAt || 0);

          const expired = !updatedAt || Date.now() - updatedAt > TTL_MS;

          if (expired) {
            get().clearCheckoutData({ touch: true });

            // чтобы после сброса можно было сразу повторно нажать
            set({ DBClick: false });

            return 'nothing';
          }
        }
      } catch {}

      if (get().DBClick === true) {
        return;
      } else {
        set({ DBClick: true });
      }
      get().cancelCardPayment();
      const checkoutRevision = get().cardPaymentRevision;
      const checkoutCity = stores.cities.getState().thisCity;
      const recommendationExperiment = getRecommendationExperiment();

      let data: ActionRequest<'create_order_pre'>;
      let paymentFlowId = '';
      const { typeOrder, typePay, orderAddr } = get();
      if (!typePay?.id) {
        set({ DBClick: false });
        stores.header
          .getState()
          .setActiveModalAlert(true, 'Выберите способ оплаты.', false);
        return 'nothing';
      }
      const xy =
        typeOrder === 'pic' || !orderAddr
          ? null
          : getDeliveryCoordinates(orderAddr);
      if (typeOrder !== 'pic' && !xy) {
        set({ DBClick: false });
        get().setAddrDiv(null);
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Не удалось определить адрес доставки. Пожалуйста, выберите адрес из списка ещё раз.',
            false
          );
        return 'nothing';
      }
      // Кука общая для вкладок и может измениться после проверки кода в этой корзине.
      const promoName = get().checkPromo?.st
        ? (get().promoInfo?.promo_name ?? '')
        : '';

      const sdacha = typePay.id === 'cash' ? get().sdacha : 0;

      const ytoken = stores.header.getState().YToken;

      //самовывоз
      if (typeOrder == 'pic') {
        data = {
          type: 'create_order_pre' as const,
          token,
          city_id,
          promoName,
          sdacha: 0,
          // comment: get().comment,
          comment: '',
          typePay: typePay.id,
          typeOrder: 1,
          point_id: (get().orderPic || null)?.id,
          dateTimeOrder: JSON.stringify(
            get().dateTimeOrder ?? {
              date: '',
              name: 'В ближайшее время',
              id: -1,
            }
          ),
          cart: JSON.stringify(get().items),
          free_drive: get().free_drive,
          ytoken: ytoken,
          //rtoken: typeof window !== "undefined" ? window?.roistat?.getVisit?.() || 0 : 0,
          rtoken: 0,
          ...getVisitIds(),
        };
      } else {
        data = {
          type: 'create_order_pre' as const,
          token,
          city_id,
          promoName,
          sdacha: sdacha,
          addr: JSON.stringify({ ...orderAddr, xy }),
          point_id: orderAddr?.point_id,
          comment: get().comment,
          typePay: typePay.id,
          typeOrder: 0,
          dateTimeOrder: JSON.stringify(
            get().dateTimeOrder ?? {
              date: '',
              name: 'В ближайшее время',
              id: -1,
            }
          ),
          cart: JSON.stringify(get().items),
          free_drive: get().free_drive,
          ytoken: ytoken,
          //rtoken: typeof window !== "undefined" ? window?.roistat?.getVisit?.() || 0 : 0,
          rtoken: 0,
          ...getVisitIds(),
        };
      }

      const paymentMethod = String(get().typePay?.id || '').toLowerCase();
      const cardConfirmation =
        options.confirmation === 'redirect' ? 'redirect' : 'embedded';
      // Причина сбоя встроенной формы, после которого клиент выбрал страницу ЮKassa.
      const formFailure =
        cardConfirmation === 'redirect' &&
        typeof options.formFailure === 'string'
          ? options.formFailure
          : '';
      const checkoutFingerprint =
        paymentMethod === 'online'
          ? cardCheckoutFingerprint(get(), token, city_id)
          : '';
      const savedRequest =
        paymentMethod === 'online' ? readCardCheckoutRequest(token) : null;
      const sameAttempt =
        get().cardCheckoutAttemptActive &&
        savedRequest?.city === city_id &&
        savedRequest.fingerprint === checkoutFingerprint &&
        !['confirmed', 'canceled'].includes(get().paidConfirmationState);
      const currentAttempt = () =>
        get().cardPaymentRevision === checkoutRevision &&
        stores.header.getState().token === token &&
        stores.cities.getState().thisCity === checkoutCity;
      const currentPreparation = () =>
        currentAttempt() &&
        String(get().typePay?.id || '').toLowerCase() === paymentMethod &&
        (get().checkPromo?.st ? (get().promoInfo?.promo_name ?? '') : '') ===
          promoName &&
        cardCheckoutFingerprint(get(), token, city_id) === checkoutFingerprint;
      const unverifiedPromo = () =>
        Boolean(
          get().promoRequest ||
          get().checkPromo?.reason ||
          (!get().checkPromo?.st && get().checkPromo?.code)
        );
      const stopForPromo = () => {
        const message =
          'Проверьте промокод и итоговую сумму в корзине перед оплатой.';
        if (paymentMethod === 'online') {
          set({
            DBClick: false,
            cardPreflightState: 'rejected',
            cardPreflightMessage: message,
          });
        } else {
          set({ DBClick: false });
        }
        if (paymentMethod !== 'online' || !get().openConfirmForm) {
          stores.header.getState().setActiveModalAlert(true, message, false);
        }
        return 'nothing' as const;
      };
      if (!sameAttempt) {
        // Повторная загрузка и переход к ЮKassa могут создавать новый заказ
        // в обход формы оформления. Восстановление уже созданного заказа не трогаем.
        if (typeOrder === 'pic' && !(Number(data.point_id) > 0)) {
          set({ DBClick: false });
          stores.header
            .getState()
            .setActiveModalAlert(true, 'Выберите кафе для самовывоза.', false);
          return 'nothing';
        }
        const preflight = get().cardPreflightState;
        const retryingCard =
          paymentMethod === 'online' &&
          (formFailure ||
            preflight === 'error' ||
            preflight === 'storage_error');
        if (
          unverifiedPromo() ||
          (retryingCard && get().promoInfo && !promoName)
        )
          return stopForPromo();
        if (retryingCard && promoName) {
          set({ cardPreflightState: 'loading' });
          const result = await get()
            .getInfoPromo(promoName, city_id)
            .catch(() => null);
          if (!currentAttempt()) return 'nothing';
          if (
            !result?.st ||
            result.reason ||
            unverifiedPromo() ||
            !currentPreparation()
          )
            return stopForPromo();
        }
        const state = get();
        const paymentError = newOrderPaymentError({
          typeOrder,
          city: city_id,
          paymentId: typePay.id,
          userId: stores.profile.getState().userInfo?.id,
          amount: cartTotal(state),
          deliveryFee: orderAddr?.sum_div,
          schedule: state.dateTimeOrder,
        });
        if (paymentError) {
          set({ DBClick: false });
          if (paymentMethod === 'online' && state.openConfirmForm) {
            set({
              cardPreflightState: 'rejected',
              cardPreflightMessage: paymentError,
            });
          } else {
            stores.header
              .getState()
              .setActiveModalAlert(true, paymentError, false);
          }
          return 'nothing';
        }
        // Повтор после сбоя загрузки скрипта (и уход на страницу ЮKassa) — та же попытка
        // оплаты: её события остаются в одной цепочке и видно, чем она закончилась.
        const retryAfterScriptFailure =
          paymentMethod === 'online' &&
          preflight === 'error' &&
          get().cardScriptFailures > 0;
        // Новое оформление не зависит от старого платежа. Его по-прежнему обрабатывает сервер.
        get().resetPaidConfirmation();
        clearPendingSbpOrder();
        clearCardCheckoutRequest(token);
        if (!retryAfterScriptFailure) endPaymentFlow();
        set({
          pendingSbpOrder: null,
          checkNewOrder: null,
          cardEmbeddedContext: null,
          cardHostedContext: null,
          cardHostedUrl: null,
          cardCheckoutAttemptActive: false,
        });
      }
      if (paymentMethod === 'online') data.checkout_guard = 1;
      if (paymentMethod === 'online') {
        const existing = readCardCheckoutRequest(token);
        const pending = get().pendingPaidOrder;
        if (sameAttempt && existing) {
          if (existing?.reference && !pending)
            get().registerPaidOrder(
              {
                ...existing.reference,
                city: existing.city,
                method: 'online',
                trackPurchase: false,
              },
              token
            );
          const embedded = get().cardEmbeddedContext;
          const hosted = get().cardHostedContext;
          const owns = (context: PaymentContext) =>
            existing?.reference &&
            context?.owner === existing.owner &&
            context.city === city_id &&
            context.pointId === existing.reference.pointId &&
            context.orderId === existing.reference.orderId;
          if (
            existing?.confirmation === 'embedded' &&
            embedded &&
            owns(embedded) &&
            get().paidConfirmationState === 'idle'
          ) {
            set({
              DBClick: false,
              cardPreflightState: 'idle',
              checkNewOrder: embedded.check,
            });
            await get().showCardPayment(
              embedded.confirmationToken,
              embedded.eventBase ?? {},
              funcClose
            );
            return 'wait_payment';
          }
          const hostedUrl =
            hosted && owns(hosted) ? (hosted.url ?? null) : null;
          set({
            DBClick: false,
            cardHostedUrl: hostedUrl,
            cardPreflightState:
              existing && !existing.reference
                ? 'uncertain'
                : hostedUrl
                  ? 'hosted'
                  : 'existing',
          });
          return 'wait_payment';
        }
        set({
          cardPreflightRetry: () =>
            currentPreparation()
              ? get().createOrder(token, city_id, funcClose)
              : 'nothing',
          cardPreflightHosted: async () => {
            if (!currentPreparation()) return 'nothing';
            const result = await get().createOrder(token, city_id, funcClose, {
              confirmation: 'redirect',
            });
            if (
              result === 'wait_payment' &&
              get().cardPreflightState === 'hosted'
            )
              get().startHostedCardRedirect();
          },
        });
        if (
          cardConfirmation === 'redirect' &&
          !formFailure &&
          get().cardScriptFailures < 1
        ) {
          set({ DBClick: false, cardPreflightState: 'error' });
          return 'wait_payment';
        }
      }
      if (['online', 'pay_page', 'sbp'].includes(paymentMethod)) {
        paymentFlowId =
          paymentMethod === 'online'
            ? getPaymentFlowId({ create: false }) || beginPaymentFlow()
            : beginPaymentFlow();
        data.payment_flow_id = paymentFlowId;
        trackPaymentClientEvent('checkout_started', {
          payment_flow_id: paymentFlowId,
          payment_action: 'create_order_pre',
          payment_method: paymentMethod,
          point_id: data.point_id,
          amount_minor: Math.max(
            0,
            Math.round(Number(get().allPrice || 0) * 100)
          ),
          outcome: 'pending',
        });
      }

      if (paymentMethod === 'online') {
        const preflightBase = {
          payment_flow_id: paymentFlowId,
          payment_action: 'widget',
          payment_method: 'online',
          payment_confirmation: cardConfirmation,
        };
        if (cardConfirmation === 'embedded') {
          set({ cardPreflightState: 'loading' });
          const startedAt = Date.now();
          let failure = 'script_error';
          trackPaymentClientEvent('widget_script_started', {
            ...preflightBase,
            ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
            outcome: 'pending',
          });
          const Widget = await ensureYooMoneyCheckoutWidget(
            CARD_SCRIPT_TIMEOUT_MS,
            (reason) => {
              failure = reason;
            }
          );
          if (currentAttempt() && unverifiedPromo()) return stopForPromo();
          if (!currentPreparation()) {
            if (currentAttempt()) {
              set({ DBClick: false, cardPreflightState: 'idle' });
            }
            return 'nothing';
          }
          trackPaymentClientEvent(
            Widget ? 'widget_script_loaded' : 'widget_script_failed',
            {
              ...preflightBase,
              ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
              duration_ms: Date.now() - startedAt,
              outcome: Widget ? 'success' : 'error',
              ...(!Widget ? { reason: failure } : {}),
            }
          );
          if (!Widget) {
            set({
              DBClick: false,
              cardPreflightState: 'error',
              cardScriptFailures: get().cardScriptFailures + 1,
            });
            return 'wait_payment';
          }
          set({ cardScriptFailures: 0 });
        } else {
          trackPaymentClientEvent('hosted_payment_selected', {
            ...preflightBase,
            outcome: 'pending',
            // Уход после сбоя формы: причина, число неудачных показов и заказ,
            // у которого форма не открылась (новый заказ ещё не создан).
            ...(formFailure
              ? {
                  reason: formFailure,
                  widget_attempt: options.formAttempt?.count,
                  point_id: options.formAttempt?.point_id,
                  order_id: options.formAttempt?.order_id,
                }
              : {}),
          });
          data.payment_confirmation = 'redirect';
        }
        if (!checkoutFingerprint || !currentPreparation()) {
          set({ DBClick: false, cardPreflightState: 'idle' });
          return 'nothing';
        }
        const marker = saveCardCheckoutRequest(
          token,
          {
            fingerprint: checkoutFingerprint,
            city: city_id,
            confirmation: cardConfirmation,
          },
          { requirePersistence: cardConfirmation === 'redirect' }
        );
        if (!marker) {
          set({ DBClick: false, cardPreflightState: 'storage_error' });
          return 'wait_payment';
        }
        set({
          cardPreflightState: 'creating',
          cardPreflightMessage: '',
          cardCheckoutAttemptActive: true,
        });
      }
      const checkoutId = checkoutIdFor(city_id);
      if (checkoutId) data.checkout_id = checkoutId;
      const checkoutStep = {
        checkoutId,
        token,
        city: city_id,
        typeOrder,
        payment: paymentMethod,
      };
      void trackCheckoutStep('submitted', checkoutStep);
      let json;
      const creation = { token };
      set({ orderCreationInFlight: creation });
      try {
        json = await api('cart', data);
      } catch (error) {
        if (paymentMethod !== 'online') throw error;
        json = {
          st: false,
          text: 'Не удалось получить ответ о создании заказа. Проверьте историю заказов.',
        };
      } finally {
        if (get().orderCreationInFlight === creation)
          set({ orderCreationInFlight: null });
      }
      if (json?.st !== true)
        void trackCheckoutStep('rejected', {
          ...checkoutStep,
          reason: json?.text,
        });

      if (paymentMethod === 'online') {
        const pointId = Number(
          json?.check?.order?.point_id ?? json?.payment_order?.point_id
        );
        const orderId = Number(
          json?.check?.order?.order_id ??
            json?.order_id ??
            json?.payment_order?.order_id
        );
        if (
          Number.isSafeInteger(pointId) &&
          pointId > 0 &&
          Number.isSafeInteger(orderId) &&
          orderId > 0
        ) {
          saveCardCheckoutRequest(token, {
            fingerprint: checkoutFingerprint,
            city: city_id,
            confirmation: cardConfirmation,
            reference: { pointId, orderId },
          });
        }
      }

      if (
        get().cardPaymentRevision !== checkoutRevision ||
        stores.cities.getState().thisCity !== checkoutCity ||
        String(get().typePay?.id || '').toLowerCase() !== paymentMethod ||
        (paymentMethod === 'online' && !currentPreparation())
      ) {
        if (currentAttempt()) set({ DBClick: false });
        return 'nothing';
      }

      if (paymentMethod === 'online') set({ DBClick: false });
      else
        setTimeout(() => {
          if (currentAttempt()) set({ DBClick: false });
        }, 300);

      if (paymentMethod === 'online' && json?.st !== true) {
        const marker = readCardCheckoutRequest(token);
        if (
          json?.st === false &&
          json?.checkout_attempt === 'not_started' &&
          !marker?.reference &&
          marker?.fingerprint === checkoutFingerprint
        ) {
          clearCardCheckoutRequest(token);
          set({
            DBClick: false,
            cardPreflightState: 'rejected',
            cardPreflightMessage:
              typeof json?.text === 'string'
                ? json.text.slice(0, 500)
                : 'Проверьте данные заказа и попробуйте ещё раз.',
          });
          return 'wait_payment';
        }
        if (marker?.reference)
          get().registerPaidOrder(
            {
              ...marker.reference,
              city: marker.city,
              method: 'online',
              trackPurchase: false,
            },
            token
          );
        set({
          DBClick: false,
          cardPreflightState: marker?.reference ? 'existing' : 'uncertain',
          cardPreflightMessage:
            typeof json?.text === 'string' ? json.text.slice(0, 500) : '',
        });
        return 'wait_payment';
      }
      if (
        paymentMethod === 'online' &&
        !readCardCheckoutRequest(token)?.reference
      ) {
        set({ DBClick: false, cardPreflightState: 'uncertain' });
        return 'wait_payment';
      }

      if (json?.st === true) {
        if (json.check?.order) {
          const order = json.check.order;
          json.check = {
            ...json.check,
            order: {
              ...order,
              point_id: order.point_id ?? data.point_id,
              order_id: order.order_id ?? json.order_id,
              recommendationExperiment,
            },
          };
        }
        const paymentEventBase = {
          payment_flow_id: paymentFlowId,
          payment_action: 'create_order_pre',
          payment_method: paymentMethod,
          point_id: json?.check?.order?.point_id ?? data?.point_id,
          order_id: json?.check?.order?.order_id ?? json?.order_id,
          amount_minor: Math.max(
            0,
            Math.round(Number(get().allPrice || 0) * 100)
          ),
        };

        // wait_payment возвращается и при восстановлении оплаты или ошибке виджета.
        // Подтверждение корзины относится только к созданному заказу.
        if (
          claimOrderEvent(
            'cart_confirm',
            paymentEventBase.point_id,
            paymentEventBase.order_id
          )
        ) {
          void stores.profile
            .getState()
            .saveUserActions('cart_confirm', '', get().allPrice)
            .catch(() => {});
        }

        if (paymentFlowId) {
          trackPaymentClientEvent('order_created', {
            ...paymentEventBase,
            outcome: 'success',
            has_payment_session: Boolean(json?.pay?.pay?.confirmation),
          });
        }

        set({
          checkNewOrder: json?.check,
        });

        if (paymentMethod === 'online' || paymentMethod === 'sbp') {
          get().registerPaidOrder(
            {
              orderId: json?.check?.order?.order_id ?? json?.order_id,
              pointId: json?.check?.order?.point_id ?? data.point_id,
              city: city_id,
              method: paymentMethod,
              cartKey: paidCartKey(get().items),
              recommendationExperiment,
            },
            token,
            json?.check
          );

          //set({
          //  openPayForm: true
          //})

          if (paymentMethod === 'sbp') {
            const paymentUrl = sbpConfirmationUrl(
              json?.pay?.pay?.confirmation?.confirmation_url
            );
            const pending = savePendingSbpOrder({
              orderId: json?.check?.order?.order_id ?? json?.order_id,
              pointId: json?.check?.order?.point_id ?? data.point_id,
              city: city_id,
            });
            set({
              pendingSbpOrder: pending,
              sbpPaymentState: paymentUrl ? 'ready' : 'error',
              sbpPaymentUrl: paymentUrl,
            });
            if (!paymentUrl) {
              stores.header
                .getState()
                .setActiveModalAlert(
                  true,
                  'ЮKassa не вернула ссылку на оплату СБП. Для новой попытки оформите заказ заново.',
                  false
                );
            }
          }

          if (paymentMethod === 'online') {
            trackPaymentClientEvent('provider_payment_created', {
              ...paymentEventBase,
              outcome: 'success',
              has_payment_session: Boolean(
                json?.pay?.pay?.confirmation?.confirmation_token
              ),
            });
            if (cardConfirmation === 'redirect') {
              const hostedUrl = hostedCardConfirmationUrl(
                json?.pay?.pay?.confirmation?.confirmation_url
              );
              const request = readCardCheckoutRequest(token);
              set({
                DBClick: false,
                cardHostedUrl: hostedUrl,
                cardPreflightState: hostedUrl ? 'hosted' : 'existing',
                cardHostedContext:
                  hostedUrl && request?.reference
                    ? {
                        ...request.reference,
                        owner: request.owner,
                        city: city_id,
                        url: hostedUrl,
                      }
                    : null,
              });
            } else {
              const request = readCardCheckoutRequest(token);
              set({
                cardPreflightState: 'idle',
                cardHostedUrl: null,
                cardEmbeddedContext: request?.reference
                  ? {
                      ...request.reference,
                      owner: request.owner,
                      city: city_id,
                      check: json?.check,
                      confirmationToken:
                        json?.pay?.pay?.confirmation?.confirmation_token,
                      eventBase: paymentEventBase,
                    }
                  : null,
              });
              await get().showCardPayment(
                json?.pay?.pay?.confirmation?.confirmation_token,
                paymentEventBase,
                funcClose
              );
            }
          }

          return 'wait_payment';
        }
        return 'to_cart';
      } else {
        if (paymentFlowId) {
          endPaymentFlow();
        }
        //показать ошибку
        stores.header.getState().setActiveModalAlert(true, json?.text, false);

        return 'nothing';
      }

      // return json;

      // get().setCartLocalStorage();
    },

    // подтверждение заказа
    trueOrderCash: async (token, point_id, order_id) => {
      const revision = stores.profile.getState().sessionRevision;
      const current = () =>
        token === stores.header.getState().token &&
        revision === stores.profile.getState().sessionRevision;
      if (!token || !current()) return false;
      const paymentMethod = String(get().typePay?.id || '').toLowerCase();
      const orderMeta = get().checkNewOrder?.order;
      const numericOrderTypePay =
        orderMeta?.type_pay !== undefined &&
        orderMeta?.type_pay !== null &&
        String(orderMeta.type_pay).trim() !== ''
          ? Number(orderMeta.type_pay)
          : NaN;
      const isOrderMarkedOnline =
        Number(orderMeta?.online_pay) === 1 ||
        (!Number.isNaN(numericOrderTypePay) && numericOrderTypePay !== 1);
      const hasActiveOnlinePayment = Boolean(
        get().pendingSbpOrder ||
        get().cardEmbeddedContext ||
        get().cardHostedContext ||
        (get().cardPreflightState && get().cardPreflightState !== 'idle')
      );

      if (
        paymentMethod === 'online' ||
        paymentMethod === 'sbp' ||
        isOrderMarkedOnline ||
        hasActiveOnlinePayment
      ) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Подтверждение оплаты при получении недоступно для онлайн-заказа.',
            false
          );
        return false;
      }

      if (get().DBClick === true) {
        return false;
      } else {
        set({ DBClick: true });
      }

      const data = {
        type: 'order_true' as const,
        token,
        point_id,
        order_id,
      };

      const json = await api('cart', data).finally(() => {
        setTimeout(() => {
          if (current()) set({ DBClick: false });
        }, 300);
      });
      if (!current()) return false;

      if (json?.st === true) {
        removeLocalStorageItem('freeDrive');
        const city = stores.cities.getState().thisCity;
        if (!city) return true;
        void stores.profile
          .getState()
          .getOrderList('zakazy', city, token, { force: true });
        void stores.profile
          .getState()
          .getCountPromos_Orders(city, { force: true });
      } else {
        //показать ошибку
        stores.header.getState().setActiveModalAlert(true, json?.text, false);
      }

      return json?.st === true;
    },
  } satisfies Partial<CartState>;
}
