import type { CartStoragePorts } from './ports';
import Cookies from 'js-cookie';
import { isCartPaymentAvailable } from '@/site/shared/lib/cartPaymentOptions';
import { clearCheckoutId } from '@/site/shared/lib/checkoutIdentity';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  removeSessionStorageItem,
} from '@/site/shared/lib/browserStorage';
import { checkoutOwnerKey } from '@/site/shared/lib/cardCheckout';
import { calculateCart } from './cartCalculation';
import {
  canClearCart,
  captureCheckoutCart,
  expiredCheckout,
  forgetSavedCheckout,
  persistCart,
  readStoredCart,
} from './cartPersistence';
import type { CartState, CartContext } from './cart';

export function createCartStorage({
  set,
  get,
  stores,
}: CartContext<CartStoragePorts>) {
  return {
    captureCheckoutCart: (token, city) =>
      captureCheckoutCart(get(), token, city),

    resetCheckoutSession: (previousToken) => {
      // Не записываем корзину из памяти поверх более свежей корзины соседней вкладки.
      get().quoteReview?.finish(false);
      get().clearCheckoutData({ persist: false });
      set({
        typeOrder: 'dev',
        addrList: [],
        addressRequest: null,
        openModalBasket: false,
        nameList: null,
        checkNewOrder: null,
        datePreOrder: null,
        timePreOrder: null,
        orderCreationInFlight: null,
        DBClick: false,
        cardEmbeddedContext: null,
        cardHostedContext: null,
        sbpPaymentUrl: null,
        sbpPaymentState: 'idle',
        promoRequest: null,
      });
      if (!previousToken) return;

      // Введённый в кабинете код может быть персональным. Сохраняем выбранные
      // позиции по базовым ценам, без скидки или подарка предыдущего клиента.
      const currentToken = getLocalStorageItem('token') || Cookies.get('token');
      removeSessionStorageItem('promo_name');
      if (!currentToken || currentToken === previousToken)
        Cookies.remove('promo_name');
      if (get().promoInfo || get().checkPromo || get().itemsWithPromo.length) {
        set({
          promoInfo: null,
          itemsPromo: [],
          ...calculateCart({ ...get(), promoInfo: null }),
        });
      }

      forgetSavedCheckout(previousToken);
    },

    restoreOwnedCheckout: () => {
      const token = stores.header.getState().token;
      const cart = readStoredCart();
      const city =
        stores.cities.getState().thisCity ||
        getLocalStorageJson('setCity')?.link;
      if (
        !token ||
        !city ||
        !cart ||
        cart.city?.link !== city ||
        get().cartStorageFailed ||
        (get().pendingCatalogItems && !get().allItems.length) ||
        expiredCheckout(Number(cart.updatedAt)) ||
        cart.checkoutOwner !== checkoutOwnerKey(token)
      )
        return;
      const typeOrder = cart.typeOrder === 'pic' ? 'pic' : 'dev';
      const userId = stores.profile.getState().userInfo?.id;
      const paymentId = cart.typePay?.id;
      const pendingProfile =
        typeOrder === 'pic' &&
        userId == null &&
        (paymentId === 'online' || paymentId === 'sbp');
      const available =
        pendingProfile ||
        isCartPaymentAvailable({
          typeOrder,
          userId,
          paymentId,
          policy: stores.profile.getState().userInfo?.checkout_policy,
          schedule: cart.dateTimeOrder,
        });
      set({
        orderAddr: cart.orderAddr ?? null,
        orderPic: cart.orderPic ?? 0,
        comment: cart.comment ?? '',
        typePay: available ? (cart.typePay ?? null) : null,
        sdacha:
          paymentId === 'cash' && typeOrder === 'dev'
            ? (cart.sdacha ?? '')
            : '',
        typeOrder,
        dateTimeOrder: cart.dateTimeOrder ?? null,
        summDiv: cart.summDiv ?? 0,
        free_drive: cart.orderAddr?.free_drive ?? 0,
      });
    },

    setCartLocalStorage: (options) => {
      const result = persistCart(
        get(),
        stores.header.getState().token,
        stores.cities.getState(),
        options
      );
      if (result) set(result);
    },

    clearCartData: (expected) => {
      const state = get();
      if (expected === null || (state.pendingCatalogItems && !expected)) return;
      if (
        expected &&
        !canClearCart(
          state,
          stores.header.getState().token,
          stores.cities.getState().thisCity,
          expected
        )
      )
        return;
      clearCheckoutId();
      get().cancelCardPayment();
      get().resetCardPreflight();
      removeSessionStorageItem('promo_name');
      Cookies.remove('promo_name');

      const reset = {
        checkoutCart: null,
        pendingCatalogItems: state.pendingCatalogItems ? [] : null,
        items: [],
        itemsPromo: [],
        promoRequest: null,
        promoInfo: null,
        dateTimeOrder: null,
        timePreOrder: null,
      };
      set({ ...reset, ...calculateCart({ ...get(), ...reset }) });
      // Заменяем одним действием, без окна между removeItem и setItem.
      get().setCartLocalStorage({ touch: true, expected });
    },
  } satisfies Partial<CartState>;
}
