import {
  api,
  endPaymentFlow,
  trackPaymentClientEvent,
} from '@/site/shared/api/client';
import {
  reachGoal,
  buildPurchasePayload,
  trackPurchase,
} from '@/site/shared/analytics/metrika';
import {
  createPaidOrderConfirmation,
  paidCartKey,
} from '@/site/shared/lib/paidOrderConfirmation';
import { getLocalStorageJson } from '@/site/shared/lib/browserStorage';
import {
  clearPendingSbpOrder,
  getPendingSbpOrder,
  sbpConfirmationUrl,
} from '@/site/shared/lib/sbpPayment';
import {
  CARD_SCRIPT_TIMEOUT_MS,
  CHECKOUT_WIDGET_SCRIPT_CONTEXT,
  ensureYooMoneyCheckoutWidget,
  getPaymentWidgetErrorCode,
} from '@/site/shared/lib/checkoutWidgetLoader';
import {
  readCardCheckoutRequest,
  hostedCardConfirmationUrl,
} from '@/site/shared/lib/cardCheckout';
import type { CartContext, CartState, StoredCart } from './cart';

function getPaymentWidgetErrorText(input: unknown) {
  const error = input as {
    error?: { code?: string };
    code?: string;
    status?: string;
    type?: string;
  };
  const code = String(
    error?.error?.code || error?.code || error?.status || error?.type || ''
  ).toLowerCase();

  if (code === 'internal_service_error') {
    return 'Сервис оплаты временно недоступен. Попробуйте ещё раз через несколько минут.';
  }

  return 'Не удалось открыть форму оплаты. Попробуйте ещё раз или выберите другой способ оплаты.';
}

export function createCartPayments({ set, get, stores }: CartContext) {
  return {
    ...createPaidOrderConfirmation({
      set,
      get,
      request: api,
      getToken: () => stores.header.getState().token,
      getCity: () => stores.cities.getState().thisCity,
      onConfirmed: async (pending, token, check) => {
        const stillCurrent = () =>
          stores.header.getState().token === token &&
          get().pendingPaidOrder === pending &&
          stores.cities.getState().thisCity === pending.city;
        if (!stillCurrent()) return;
        clearPendingSbpOrder();
        set({
          pendingSbpOrder: null,
          sbpPaymentState: 'succeeded',
          sbpPaymentUrl: null,
        });
        endPaymentFlow();
        const checkoutOrder = get().checkNewOrder?.order;
        const matchesOrder =
          Number(checkoutOrder?.order_id) === pending.orderId &&
          Number(checkoutOrder?.point_id) === pending.pointId;
        const ownsOpenCheckout = matchesOrder && get().openConfirmForm;
        set({ paidConfirmationNavigate: Boolean(ownsOpenCheckout) });
        const savedCart = getLocalStorageJson<StoredCart>('setCart');
        const cartItems = get().items.length
          ? get().items
          : savedCart?.city?.link === pending.city
            ? savedCart.items
            : get().items;
        const matchingCheckout =
          pending.cartKey &&
          paidCartKey(cartItems ?? []) === pending.cartKey &&
          (!checkoutOrder || matchesOrder);
        if (matchingCheckout) get().clearCartData();
        if (ownsOpenCheckout)
          set({
            openConfirmForm: false,
            openPayForm: false,
            openModalBasket: false,
          });
        void stores.profile
          .getState()
          .getOrderList('zakazy', pending.city, token, { force: true });
        void stores.profile
          .getState()
          .getCountPromos_Orders(pending.city, { force: true });
        // Повторный возврат/новая вкладка не доказывают новую покупку для аналитики.
        if (pending.trackPurchase === false) return;
        // После перезагрузки состав заново читается с сервера, а не из хранилища браузера.
        let details = check;
        if (!details?.order) {
          try {
            const response = await api('zakazy', {
              type: 'get_order' as const,
              city_id: pending.city,
              user_id: token,
              point_id: pending.pointId,
              order_id: pending.orderId,
            });
            if (response?.order)
              details = {
                order: { ...response.order, order_id: pending.orderId },
                items: response.order_items || response.items_order || [],
              };
          } catch {}
        }
        if (!stillCurrent()) return;
        if (details?.order) {
          const typeOrder =
            Number(details.order.type_order_ ?? details.order.type_order) === 2
              ? 'pic'
              : 'dev';
          const params = {
            city: pending.city === 'samara' ? 'Самара' : 'Тольятти',
            type_pay: pending.method === 'sbp' ? 'СБП' : 'Картой на сайте',
            typeOrder: typeOrder === 'pic' ? 'Самовывоз' : 'Доставка',
          };
          try {
            const first = trackPurchase(
              buildPurchasePayload({
                order: {
                  ...details.order,
                  point_id: pending.pointId,
                  order_id: pending.orderId,
                  recommendationExperiment: pending.recommendationExperiment,
                },
                items: (details.items || []).map((item) => ({
                  id: item.item_id ?? item.id,
                  name: item.name,
                  price: item.price,
                  category: item.cat_name,
                  quantity: item.count,
                })),
                goalParams: params,
              })
            );
            if (!first) return;
            reachGoal('pay_order', params, pending.city);
            reachGoal(
              `pay_order_${typeOrder}_${pending.method}`,
              params,
              pending.city
            );
            if (pending.method === 'online')
              void stores.profile
                .getState()
                .saveUserActions(
                  'true_pay_online_order',
                  '',
                  details.order.sum_order
                )
                .catch(() => {});
          } catch {
            /* Аналитика не влияет на подтверждение заказа. */
          }
        }
      },
    }),

    resetCardPreflight: () =>
      set({
        DBClick: false,
        cardFormAttempt: null,
        cardPreflightState: 'idle',
        cardScriptFailures: 0,
        cardCheckoutAttemptActive: false,
        cardPreflightRetry: null,
        cardPreflightHosted: null,
        cardHostedUrl: null,
        cardPreflightMessage: '',
      }),

    startHostedCardRedirect: () => {
      const url = hostedCardConfirmationUrl(get().cardHostedUrl);
      const token = stores.header.getState().token;
      const request = readCardCheckoutRequest(token);
      const context = get().cardHostedContext;
      if (
        !url ||
        !request?.reference ||
        request.confirmation !== 'redirect' ||
        request.city !== stores.cities.getState().thisCity ||
        context?.owner !== request.owner ||
        context.pointId !== request.reference.pointId ||
        context.orderId !== request.reference.orderId ||
        context.url !== url
      )
        return false;
      try {
        trackPaymentClientEvent(
          'payment_redirect_started',
          {
            payment_action: 'widget',
            payment_method: 'online',
            payment_confirmation: 'redirect',
            point_id: context.pointId,
            order_id: context.orderId,
            outcome: 'pending',
          },
          { beacon: true }
        );
        window.location.assign(url);
        return true;
      } catch {
        return false;
      }
    },

    cancelCardPayment: () => {
      clearInterval(get().cardRenderTimer ?? undefined);
      const checkout = get().global_checkout;
      set({
        cardPaymentRevision: get().cardPaymentRevision + 1,
        cardPaymentState: 'idle',
        cardRenderTimer: null,
        retryCardPayment: null,
        cardHostedFallback: null,
        global_checkout: null,
      });
      try {
        checkout?.destroy?.();
      } catch {}
    },

    // Встроенная форма не открылась: закрываем эту попытку, как при закрытии формы,
    // и создаём новый заказ с оплатой на странице ЮKassa.
    payCardOnHostedPage: async () => {
      const reason = get().cardHostedFallback;
      if (
        !reason ||
        get().cardPaymentState !== 'error' ||
        get().paidConfirmationState !== 'idle' ||
        get().DBClick === true
      )
        return 'nothing';
      const city = stores.cities.getState().thisCity;
      if (!city) return 'nothing';
      const formAttempt = get().cardFormAttempt ?? undefined;
      get().cancelCardPayment();
      set({ cardCheckoutAttemptActive: false });
      const result = await get().createOrder(
        stores.header.getState().token,
        city,
        undefined,
        { confirmation: 'redirect', formFailure: reason, formAttempt }
      );
      if (result === 'wait_payment' && get().cardPreflightState === 'hosted')
        get().startHostedCardRedirect();
      // Заказ не создан и показывать нечего — возвращаем клиента к оформлению.
      else if (
        get().cardPreflightState === 'idle' &&
        get().cardPaymentState === 'idle' &&
        !get().checkNewOrder
      )
        get().setConfirmForm(false);
      return result;
    },

    check_pay_sbp: async (order_id, point_id) => {
      const data = { order_id, point_id };

      const json = await api('cart', data);

      return json;
    },

    restorePendingSbpOrder: () => {
      const pending = getPendingSbpOrder();
      set({ pendingSbpOrder: pending });
      return pending;
    },

    // Старый интерфейс фронта сохранён; подтверждение использует общий серверный метод.
    checkSbpPaymentStatus: async (token, onSuccess) => {
      const sbp = get().pendingSbpOrder || getPendingSbpOrder();
      if (!get().pendingPaidOrder && sbp)
        get().registerPaidOrder({ ...sbp, method: 'sbp' }, token);
      if (!get().pendingPaidOrder || !token) return 'missing';
      const wasConfirmed = get().paidConfirmationState === 'confirmed';
      const status = await get().checkPaidOrder();
      if (status === 'confirmed' && !wasConfirmed) onSuccess?.();
      if (status === 'canceled')
        set({ sbpPaymentState: 'canceled', sbpPaymentUrl: null });
      return status === 'confirmed' ? 'succeeded' : status;
    },

    startSbpRedirect: (confirmationUrl) => {
      const url = sbpConfirmationUrl(confirmationUrl || get().sbpPaymentUrl);
      if (!url || typeof window === 'undefined') {
        set({ sbpPaymentState: 'error' });
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'ЮKassa не вернула ссылку на оплату СБП. Для новой попытки оформите заказ заново.',
            false
          );
        return 'error';
      }

      try {
        set({ sbpPaymentState: 'pending' });
        const sbpOrder = get().pendingSbpOrder || get().pendingPaidOrder;
        trackPaymentClientEvent(
          'payment_redirect_started',
          {
            payment_action: 'widget',
            payment_method: 'sbp',
            payment_confirmation: 'redirect',
            point_id: sbpOrder?.pointId,
            order_id: sbpOrder?.orderId,
            outcome: 'pending',
          },
          { beacon: true }
        );
        window.location.assign(url);
        return 'pending';
      } catch {
        set({ sbpPaymentState: 'error' });
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Не удалось открыть страницу оплаты СБП. Для новой попытки оформите заказ заново.',
            false
          );
        return 'error';
      }
    },

    // Повтор открывает форму уже созданного платежа и не создаёт новый заказ.
    showCardPayment: async (confirmationToken, paymentEventBase, funcClose) => {
      get().cancelCardPayment();
      const revision = get().cardPaymentRevision + 1;
      const current = () => get().cardPaymentRevision === revision;
      // Первый показ формы заказа — 1, каждый повтор для того же заказа — на единицу больше.
      const formKey = `${paymentEventBase?.point_id ?? ''}_${paymentEventBase?.order_id ?? ''}`;
      const previousAttempt = get().cardFormAttempt;
      const formAttempt =
        previousAttempt?.key === formKey ? previousAttempt.count + 1 : 1;
      set({
        cardFormAttempt: {
          key: formKey,
          count: formAttempt,
          point_id: paymentEventBase?.point_id,
          order_id: paymentEventBase?.order_id,
        },
        cardPaymentRevision: revision,
        cardPaymentState: 'loading',
        cardHostedFallback: null,
        global_checkout: null,
        cardRenderTimer: null,
        retryCardPayment: () =>
          get().showCardPayment(confirmationToken, paymentEventBase, funcClose),
      });
      const track = (
        name: string,
        values: Parameters<typeof trackPaymentClientEvent>[1]
      ) =>
        trackPaymentClientEvent(name, {
          ...paymentEventBase,
          payment_action: 'widget',
          widget_attempt: formAttempt,
          ...values,
        });
      const fail = (
        name: string,
        reason: string,
        text: string,
        details: Parameters<typeof trackPaymentClientEvent>[1] = {}
      ) => {
        if (
          !current() ||
          get().cardPaymentState === 'error' ||
          ['complete', 'confirming'].includes(get().cardPaymentState)
        )
          return;
        clearInterval(get().cardRenderTimer ?? undefined);
        // Отказ банка и ошибки самого платежа страницей ЮKassa не обойти —
        // её предлагаем, только когда форма не загрузилась.
        const formNotLoaded =
          name === 'widget_script_failed' ||
          name === 'widget_render_timeout' ||
          name === 'widget_render_failed' ||
          reason === 'constructor_error';
        set({
          cardPaymentState: 'error',
          cardRenderTimer: null,
          cardHostedFallback: formNotLoaded ? reason : null,
        });
        track(name, { ...details, outcome: 'error', reason });
        stores.header.getState().setActiveModalAlert(true, text, false);
      };
      const scriptStartedAt = Date.now();
      let scriptFailure = 'script_error';
      track('widget_script_started', {
        ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
        outcome: 'pending',
      });
      const Widget = await ensureYooMoneyCheckoutWidget(
        CARD_SCRIPT_TIMEOUT_MS,
        (reason) => {
          scriptFailure = reason;
        }
      );
      if (!current()) return;
      if (!Widget || !confirmationToken) {
        fail(
          'widget_script_failed',
          scriptFailure,
          'Не удалось загрузить форму оплаты. Проверьте интернет и попробуйте снова.',
          {
            ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
            duration_ms: Date.now() - scriptStartedAt,
            has_payment_session: Boolean(confirmationToken),
          }
        );
        return;
      }
      track('widget_script_loaded', {
        ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
        duration_ms: Date.now() - scriptStartedAt,
        outcome: 'success',
      });
      let checkout;
      try {
        checkout = new Widget({
          confirmation_token: confirmationToken,
          error_callback: (error) =>
            fail(
              'widget_error',
              'widget_callback',
              getPaymentWidgetErrorText(error),
              {
                provider_error_code: getPaymentWidgetErrorCode(error),
              }
            ),
        });
      } catch (error) {
        fail(
          'widget_error',
          'constructor_error',
          'Не удалось открыть форму оплаты. Попробуйте снова.',
          {
            provider_error_code: getPaymentWidgetErrorCode(error),
          }
        );
        return;
      }
      if (get().cardPaymentState === 'error') {
        checkout.destroy();
        return;
      }
      set({ global_checkout: checkout });
      track('widget_constructed', { outcome: 'success' });
      checkout.on('success', () => {
        if (!current()) return;
        clearInterval(get().cardRenderTimer ?? undefined);
        set({
          cardPaymentState: 'confirming',
          retryCardPayment: null,
          cardRenderTimer: null,
          cardEmbeddedContext: null,
        });
        track('widget_success', { outcome: 'success' });
        try {
          checkout.destroy();
        } catch {}
        set({ global_checkout: null });
        void get().startPaidConfirmation();
      });
      checkout.on('fail', (error) => {
        fail(
          'widget_fail',
          'widget_callback',
          getPaymentWidgetErrorText(error),
          {
            provider_error_code: getPaymentWidgetErrorCode(error),
          }
        );
      });
      let tries = 0;
      const timer = setInterval(() => {
        if (!current()) {
          clearInterval(timer);
          return;
        }
        tries += 1;
        const targetId = document.getElementById('payment-form-confirm')
          ? 'payment-form-confirm'
          : 'payment-form';
        if (!document.getElementById(targetId)) {
          if (tries >= 20) {
            clearInterval(timer);
            set({ cardRenderTimer: null });
            fail(
              'widget_render_timeout',
              'widget_timeout',
              'Не удалось загрузить форму оплаты. Попробуйте снова.'
            );
          }
          return;
        }
        clearInterval(timer);
        set({ cardRenderTimer: null });
        track('widget_render_started', {
          widget_target: targetId,
          outcome: 'pending',
        });
        const renderDeadline = setTimeout(() => {
          if (!current()) return;
          set({ cardRenderTimer: null });
          fail(
            'widget_render_timeout',
            'widget_timeout',
            'Не удалось загрузить форму оплаты. Попробуйте снова.'
          );
        }, 12000);
        set({ cardRenderTimer: renderDeadline });
        Promise.resolve()
          .then(() => checkout.render(targetId))
          .then(() => {
            if (
              !current() ||
              get().cardPaymentState === 'error' ||
              ['complete', 'confirming'].includes(get().cardPaymentState)
            )
              return;
            set({ cardPaymentState: 'ready' });
            track('widget_rendered', {
              widget_target: targetId,
              outcome: 'success',
            });
          })
          .catch(() =>
            fail(
              'widget_render_failed',
              'widget_callback',
              'Не удалось загрузить форму оплаты. Проверьте интернет и попробуйте снова.'
            )
          )
          .finally(() => {
            clearTimeout(renderDeadline);
            if (current()) set({ cardRenderTimer: null });
          });
      }, 300);
      set({ cardRenderTimer: timer });
    },
  } satisfies Partial<CartState>;
}
