import { readInteger } from './numbers';
import {
  endPaymentFlow,
  getPaymentFlowId,
  trackPaymentClientEvent,
} from '@/site/shared/api/client';
import { reachGoal } from '@/site/shared/analytics/metrika';
import { clearCheckoutId } from '@/site/shared/lib/checkoutIdentity';
import { freeDeliveryFlag } from './cartTotals';
import { calculateCart } from './cartCalculation';
import type { CartContext, CartState } from './cart';

export const clearedSchedule = {
  dateTimeOrder: null,
  point_id: null,
  datePreOrder: null,
  timePreOrder: null,
};

export function isValidOrderComment(comment: string) {
  return comment.length <= 80 && comment.split(/\r?\n|\r/).length <= 2;
}

export function createCartForm({ set, get }: CartContext) {
  return {
    // очистить только данные оформления (чтобы не заказать на старый адрес)
    // товары НЕ трогаем
    clearCheckoutData: (opts = { touch: true }) => {
      clearCheckoutId();
      get().cancelCardPayment();
      get().resetCardPreflight();
      set({
        cartMapRevision: get().cartMapRevision + 1,
        orderAddr: null,
        orderPic: 0,
        ...clearedSchedule,
        typePay: null,

        comment: '',
        sdacha: '',
        summDiv: 0,

        free_drive: 0,

        openPayForm: false,
        openConfirmForm: false,
        openMailForm: false,
        continueCheckoutAfterEmail: false,
        openDopsForm: false,
        openMenuCart: false,
        openMapPoints: false,
        openDataTimePicker: false,
      });

      if (get().global_checkout !== null) {
        try {
          get().global_checkout?.destroy?.();
        } catch {}
        set({ global_checkout: null });
      }

      if (opts.persist !== false)
        get().setCartLocalStorage({ touch: opts.touch });
    },

    // открытие/закрытие формы для добавления допов в заказ если в корзине есть роллы и нет соевого или имбиря или вассаби
    setDopsForm: (active) => {
      const wasOpen = get().openDopsForm;
      set({ openDopsForm: active });
      if (active && !wasOpen) {
        reachGoal('cart_modal_add_sauces');
      }
    },

    // открытие/закрытие формы указание эл почты клиента
    setMailForm: (active) => {
      set({ openMailForm: active });
    },

    // продолжить оформление после успешного сохранения email
    setContinueCheckoutAfterEmail: (active) => {
      set({ continueCheckoutAfterEmail: active });
    },

    // открытие/закрытие формы подтверждения заказа
    setConfirmForm: (active) => {
      const promoName = get().checkPromo?.st
        ? (get().promoInfo?.promo_name ?? '')
        : '';

      const dopListConfirm = get().dopListCart?.filter((it) => it.count);

      if (active === false) {
        get().cancelCardPayment();
        get().resetCardPreflight();
        const paymentFlowId = getPaymentFlowId({ create: false });
        if (paymentFlowId) {
          trackPaymentClientEvent('payment_form_closed', {
            payment_flow_id: paymentFlowId,
            payment_action: 'widget',
            payment_method: String(get().typePay?.id || ''),
            point_id:
              get().checkNewOrder?.order?.point_id ?? get().orderAddr?.point_id,
            order_id: get().checkNewOrder?.order?.order_id,
            outcome: 'cancelled',
            reason: 'user_closed',
          });
          endPaymentFlow();
        }

        if (get().global_checkout !== null) {
          get().global_checkout?.destroy?.();

          set({
            global_checkout: null,
          });
        }
      }

      set({
        openConfirmForm: active,
        promoName,
        dopListConfirm,
      });
    },

    // открытие/закрытие формы оплаты онлайн
    setPayForm: (active) => {
      if (active === false) {
        get().cancelCardPayment();
        const paymentFlowId = getPaymentFlowId({ create: false });
        if (paymentFlowId) {
          trackPaymentClientEvent('payment_form_closed', {
            payment_flow_id: paymentFlowId,
            payment_action: 'widget',
            payment_method: String(get().typePay?.id || ''),
            point_id:
              get().checkNewOrder?.order?.point_id ?? get().orderAddr?.point_id,
            order_id: get().checkNewOrder?.order?.order_id,
            outcome: 'cancelled',
            reason: 'user_closed',
          });
          endPaymentFlow();
        }
      }
      set({ openPayForm: active });
    },

    clearDataSdacha: (sdacha) => {
      return readInteger(String(sdacha).replace(/[^0-9]/g, ''));
    },

    // установить размер сдачи при оплате наличными курьеру
    setSdacha: (value) => {
      set({ sdacha: value });
      get().setCartLocalStorage();
    },

    // установить стоимость доставки
    setSummDiv: (summDiv) => {
      set({ summDiv });

      get().setCartLocalStorage();
    },

    // установить тип заказа Доставка/Самовывоз
    setTypeOrder: (pickup) => {
      const state = get();
      const typeOrder: CartState['typeOrder'] = pickup ? 'pic' : 'dev';
      if (typeOrder === state.typeOrder) return;
      const values = {
        typeOrder,
        typePay: pickup
          ? { id: 'cash', name: 'В кафе' }
          : state.typePay?.id === 'cash'
            ? null
            : state.typePay,
        sdacha: '',
        summDiv: pickup ? 0 : (state.orderAddr?.sum_div ?? 0),
        ...clearedSchedule,
      };
      const next = { ...state, ...values };
      const prices = state.promoInfo
        ? calculateCart(next, 'local')
        : { free_drive: freeDeliveryFlag(next) };
      set({ ...values, ...prices });
      get().setCartLocalStorage();
    },

    // комментарий по заказу при доставке товара
    changeComment: (event) => {
      const comment = typeof event === 'string' ? event : event.target.value;
      if (!isValidOrderComment(comment)) return;
      set({ comment });
      get().setCartLocalStorage();
    },

    // Сдача относится только к текущей оплате курьеру наличными.
    setTypePay: (typePay) => {
      set({
        typePay,
        sdacha:
          typePay?.id === 'cash' && get().typeOrder === 'dev'
            ? get().sdacha
            : '',
      });
      get().setCartLocalStorage();
    },

    // установить дату и время заказа
    setDataTimeOrder: (dateTimeOrder) => {
      set({
        dateTimeOrder,
        ...calculateCart({ ...get(), dateTimeOrder }, 'local'),
      });
      get().setCartLocalStorage();
    },
  } satisfies Partial<CartState>;
}
