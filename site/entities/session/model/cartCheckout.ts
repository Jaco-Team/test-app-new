import type { CheckoutPorts } from './ports';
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
import { orderAttempt } from './orderAttempt';
import { cartTotal } from './cartTotals';
import { quoteChanges, validQuote } from './cartQuote';
import { expiredCheckout, readStoredCart } from './cartPersistence';
import { getVisitIds } from '@/site/shared/analytics/umami';
import { trackCheckoutStep } from '@/site/shared/analytics/checkoutSteps';
import {
  claimOrderEvent,
  withOrderEventLock,
} from '@/site/shared/analytics/orderEvent';
import {
  bindCheckoutToOrder,
  checkoutIdFor,
} from '@/site/shared/lib/checkoutIdentity';
import { getRecommendationExperiment } from '@/site/shared/lib/recommendations';
import { removeLocalStorageItem } from '@/site/shared/lib/browserStorage';
import {
  canRestoreSbpPayment,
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
import type { CartContext, CartState } from './cart';

export function createCartCheckout({
  set,
  get,
  stores,
}: CartContext<CheckoutPorts>) {
  // Сервер может потребовать расчёт раньше, чем загрузился профиль.
  let quoteRequired = false;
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

      if (get().DBClick) return;
      if (get().pendingCatalogItems) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Не удалось обновить меню города. Обновите страницу и проверьте корзину.',
            false
          );
        return 'nothing';
      }
      // Свежесть ввода в этой вкладке не зависит от квоты localStorage.
      const updatedAt =
        get().cartUpdatedAt || Number(readStoredCart()?.updatedAt);
      if (typeof window !== 'undefined' && expiredCheckout(updatedAt)) {
        const expired = Number.isFinite(updatedAt) && updatedAt > 0;
        if (expired) get().clearCheckoutData({ persist: false });
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            expired
              ? 'Срок сохранённого оформления истёк. Выберите адрес, время и способ оплаты заново.'
              : 'Не удалось проверить сохранённые данные. Выберите способ оплаты ещё раз.',
            false
          );
        return 'nothing';
      }
      if (get().typePay?.id === 'sbp' && !canRestoreSbpPayment()) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Для возврата из банка разрешите сайту сохранять данные в браузере или выберите другой способ оплаты.',
            false
          );
        return 'nothing';
      }
      const currentCart = get().captureCheckoutCart(token, city_id);
      set({ DBClick: true });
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
      const attempt = orderAttempt(
        currentCart,
        data,
        options.confirmation === 'redirect' ? 'redirect' : 'embedded'
      );
      const recoveringOrder = attempt.recovering || !!options.verifyAttempt;
      const cardConfirmation = attempt.confirmation;
      // Причина сбоя встроенной формы, после которого клиент выбрал страницу ЮKassa.
      const formFailure =
        cardConfirmation === 'redirect' &&
        typeof options.formFailure === 'string'
          ? options.formFailure
          : '';
      const checkoutFingerprint = cardCheckoutFingerprint(
        get(),
        token,
        city_id
      );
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
      if (!sameAttempt && !recoveringOrder) {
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
          policy: stores.profile.getState().userInfo?.checkout_policy,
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
        if (!recoveringOrder && sameAttempt && existing) {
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
          !recoveringOrder &&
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

      if (paymentMethod === 'online' && !recoveringOrder) {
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
      }

      if (
        !recoveringOrder &&
        (quoteRequired || stores.profile.getState().userInfo?.checkout_policy)
      ) {
        const stop = (message?: string) => {
          if (currentAttempt()) {
            set({ DBClick: false, cardPreflightState: 'idle' });
            if (message)
              stores.header
                .getState()
                .setActiveModalAlert(true, message, false);
          }
          return 'nothing' as const;
        };
        const result = await api('cart', {
          ...data,
          type: 'check_my_cart',
        }).catch(() => null);
        if (!currentPreparation() || unverifiedPromo()) return stop();
        const quote = result?.quote;
        if (result?.st !== true || !validQuote(quote)) {
          return stop(
            result?.text ||
              'Не удалось проверить стоимость заказа. Попробуйте ещё раз.'
          );
        }
        if (data.point_id && Number(data.point_id) !== quote.point_id) {
          return stop('Изменилось кафе. Проверьте адрес получения заказа.');
        }
        if (!quote.payment_methods.includes(paymentMethod)) {
          return stop(result.payment_error || 'Выберите другой способ оплаты.');
        }
        const changes = quoteChanges(get(), quote);
        if (changes.length) {
          const loading = stores.header.getState().isShowLoad;
          if (loading) stores.header.getState().showLoad(false);
          const approved = await new Promise<boolean>((resolve) => {
            const finish = (accepted: boolean) => {
              if (get().quoteReview?.finish !== finish) return;
              set({ quoteReview: null });
              resolve(accepted);
            };
            set({ quoteReview: { changes, total: quote.total, finish } });
          });
          if (!approved || !currentPreparation() || unverifiedPromo())
            return stop();
          if (loading) stores.header.getState().showLoad(true);
        }
        data.cart_hash = quote.cart_hash;
      }
      if (paymentMethod === 'online') {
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
      const { id: attemptId, cartVersion } = options.verifyAttempt ?? attempt;
      // После перезагрузки пользователь мог собрать такую же корзину заново.
      const checkoutCart = { ...currentCart, cartVersion };
      const creation = { token };
      set({ orderCreationInFlight: creation });
      let checkingOrder = false;
      const verify = async () => {
        checkingOrder = true;
        if (currentAttempt()) {
          if (stores.header.getState().isShowLoad)
            stores.header.getState().showLoad(false);
          set({ cardPreflightState: 'checking_order' });
          get().setConfirmForm(true);
        }
        return api('cart', {
          type: 'get_order_attempt',
          token,
          city_id,
          order_attempt_id: attemptId,
          __background: true,
        }).catch(() => null);
      };
      let json;
      try {
        if (recoveringOrder) {
          json = await verify();
        } else {
          data.order_attempt_id = attemptId;
          attempt.mark(checkoutId);
          void trackCheckoutStep('submitted', checkoutStep);
          json = await api('cart', data).catch(() => null);
          if (!json || json.transport_error || typeof json.st !== 'boolean') {
            if (!currentAttempt()) return 'nothing';
            json = await verify();
          }
        }
      } finally {
        if (get().orderCreationInFlight === creation)
          set({ orderCreationInFlight: null });
      }
      const uncertain =
        !json ||
        json.transport_error ||
        typeof json.st !== 'boolean' ||
        ((checkingOrder || !!json.order_attempt_status) &&
          json.order_attempt_status !== 'complete');
      if (uncertain) {
        if (!currentAttempt()) return 'nothing';
        const status = json?.order_attempt_status;
        const missing = recoveringOrder && status === 'missing';
        const historyOnly =
          missing || status === 'expired' || status === 'conflict';
        if (historyOnly) {
          attempt.finish();
          if (paymentMethod === 'online') clearCardCheckoutRequest(token);
        }
        set({
          DBClick: false,
          cardPreflightState: 'uncertain',
          cardPreflightMessage: historyOnly
            ? 'Не удалось восстановить заказ. Проверьте историю перед повторным оформлением.'
            : 'Пока нет подтверждения. Проверьте заказ ещё раз или откройте историю заказов.',
          orderAttemptRetry: historyOnly
            ? null
            : () => {
                if (!currentPreparation()) return;
                return get().createOrder(token, city_id, funcClose, {
                  ...options,
                  confirmation: cardConfirmation,
                  verifyAttempt: { id: attemptId, cartVersion },
                });
              },
        });
        return 'wait_payment';
      }
      attempt.finish();
      if (currentAttempt() && checkingOrder) {
        set({ cardPreflightState: 'idle', orderAttemptRetry: null });
      }
      if (json?.st === false && validQuote(json.quote)) {
        quoteRequired = true;
        const changes = quoteChanges(get(), json.quote);
        json.text = [json.text, ...changes].filter(Boolean).join(' ');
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
        const { point_id: pointId, order_id: orderId } = paymentEventBase;
        if (checkingOrder && pointId && orderId) {
          bindCheckoutToOrder(
            attempt.checkoutId || checkoutId,
            pointId,
            orderId
          );
        }
        const total = get().allPrice;
        void withOrderEventLock(pointId, orderId, () => {
          if (
            stores.header.getState().token !== token ||
            !claimOrderEvent('cart_confirm', pointId, orderId)
          )
            return false;
          void stores.profile
            .getState()
            .saveUserActions('cart_confirm', '', total)
            .catch(() => {});
          return true;
        }).catch(() => {});

        if (paymentFlowId) {
          trackPaymentClientEvent('order_created', {
            ...paymentEventBase,
            outcome: 'success',
            has_payment_session: Boolean(json?.pay?.pay?.confirmation),
          });
        }

        set({
          checkNewOrder: json?.check,
          checkoutCart,
        });

        if (paymentMethod === 'online' || paymentMethod === 'sbp') {
          get().registerPaidOrder(
            {
              orderId: json?.check?.order?.order_id ?? json?.order_id,
              pointId: json?.check?.order?.point_id ?? data.point_id,
              city: city_id,
              method: paymentMethod,
              cartKey: checkoutCart.cartKey,
              cartVersion: checkoutCart.cartVersion,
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
        // Проверка открыла диалог до получения результата. При отказе сервера
        // не показываем за ним форму подтверждения предыдущего заказа.
        if (checkingOrder) set({ openConfirmForm: false });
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
