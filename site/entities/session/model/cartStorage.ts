import Router from 'next/router';
import {
  calculateCart,
  quantitiesChanged,
  quantityNotice,
} from './cartCalculation';
import { isCartPaymentAvailable } from '@/site/shared/lib/cartPaymentOptions';
import { api } from '@/site/shared/api/client';
import { reachGoal } from '@/site/shared/analytics/metrika';
import { clearCheckoutId } from '@/site/shared/lib/checkoutIdentity';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  removeLocalStorageItem,
  removeSessionStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import {
  getCartDisplayRows,
  getCityExtras,
} from '@/site/shared/lib/cartExtras';
import { hasCartCatalog, reconcileCartItems } from '@/site/shared/lib/cityCart';
import { clearPendingSbpOrder } from '@/site/shared/lib/sbpPayment';
import Cookies from 'js-cookie';
import {
  checkoutOwnerKey,
  clearCardCheckoutRequest,
} from '@/site/shared/lib/cardCheckout';
import type { CartState, CartContext, StoredCart } from './cart';

function expiredCheckout(cart: StoredCart) {
  const updatedAt = Number(cart.updatedAt || 0);
  return (
    !Number.isFinite(updatedAt) ||
    updatedAt <= 0 ||
    Date.now() - updatedAt > 3 * 24 * 60 * 60 * 1000
  );
}

export function createCartStorage({ set, get, stores }: CartContext) {
  function notifyAdjustment() {
    stores.header.getState().setActiveModalAlert(true, quantityNotice, false);
  }

  return {
    resetCheckoutSession: (previousToken) => {
      // Не записываем корзину из памяти поверх более свежей корзины соседней вкладки.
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
      const saved = getLocalStorageJson<StoredCart>('setCart');
      if (
        saved &&
        (!saved.checkoutOwner ||
          saved.checkoutOwner === checkoutOwnerKey(previousToken))
      ) {
        const { city, items, updatedAt } = saved;
        setLocalStorageItem(
          'setCart',
          JSON.stringify({ city, items, updatedAt })
        );
      }
    },

    restoreOwnedCheckout: () => {
      const token = stores.header.getState().token;
      const cart = getLocalStorageJson<StoredCart>('setCart');
      const city =
        stores.cities.getState().thisCity ||
        getLocalStorageJson('setCity')?.link;
      if (
        !token ||
        !city ||
        !cart ||
        cart.city?.link !== city ||
        expiredCheckout(cart) ||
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
        isCartPaymentAvailable({ typeOrder, userId, paymentId });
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

    // Восстановление корзины по каталогу города из текущего маршрута.
    getCartLocalStorage: () => {
      const cart = getLocalStorageJson<StoredCart>('setCart');
      const allItems = get().allItems;
      if (!cart || !Array.isArray(allItems) || allItems.length === 0) return;

      const cityLink =
        stores.cities.getState().thisCity ||
        getLocalStorageJson('setCity')?.link;
      if (!cityLink) return;

      const changedCity = cityLink !== cart?.city?.link;
      const reconciled = reconcileCartItems(cart.items ?? [], allItems);
      const promoName = Cookies.get('promo_name')?.trim();
      const differentPromo =
        changedCity || get().promoInfo?.promo_name !== promoName;
      set({
        cartUpdatedAt: Number(cart.updatedAt) || 0,
        ...(differentPromo && {
          promoInfo: null,
          checkPromo: null,
          itemsPromo: [],
          promoRequest: null,
        }),
        ...(changedCity && { addrList: [], pointList: [] }),
      });

      if (changedCity || expiredCheckout(cart)) {
        get().clearCheckoutData({ touch: changedCity, persist: false });
        set({ typeOrder: 'dev' });
      } else {
        get().restoreOwnedCheckout();
      }
      const corrected = reconciled.adjusted || reconciled.removed.length > 0;
      const schedule = corrected
        ? { dateTimeOrder: null, timePreOrder: null }
        : {};
      const next = { ...get(), items: reconciled.items, ...schedule };
      const prices = calculateCart(
        next,
        promoName && !next.promoInfo ? 'restoringPromo' : 'local'
      );
      const reduced = quantitiesChanged(reconciled.items, prices.items);
      set({ ...schedule, ...prices });
      get().setCartLocalStorage({ touch: changedCity });

      if (reconciled.removed.length) {
        const names = reconciled.removed.map(
          (item) => item?.name || `Товар №${item?.item_id ?? item?.id}`
        );
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            `В меню выбранного города нет: ${names.join(', ')}. Эти товары удалены из корзины.`,
            false
          );
      } else if (reconciled.adjusted || reduced) {
        notifyAdjustment();
      }

      if (promoName) {
        void get()
          .getInfoPromo(promoName, cityLink)
          .catch(() => {
            get().promoCheck();
          });
      }
    },

    applyCityCatalog: (catalog) => {
      clearCheckoutId();
      get().cancelCardPayment();
      get().resetCardPreflight();
      set({ cartMapRevision: get().cartMapRevision + 1 });
      const saved = getLocalStorageJson<StoredCart>('setCart');
      const sourceItems = get().items.length ? get().items : saved?.items;
      const reconciled = reconcileCartItems(
        sourceItems ?? [],
        catalog.all_items
      );

      const next = {
        cityExtras: getCityExtras(catalog.all_items),
        items: reconciled.items,
        allItems: catalog.all_items,
        freeItems: catalog.free_items ?? [],
        needDops: catalog.need_dop ?? {},
        promoRequest: null,
        promoInfo: null,
        checkPromo: null,
        itemsWithPromo: [],
        itemsPromo: [],
        orderAddr: null,
        orderPic: 0,
        point_id: null,
        dateTimeOrder: null,
        datePreOrder: null,
        timePreOrder: null,
        addressRequest: null,
        typePay: null,
        typeOrder: 'dev',
        comment: '',
        sdacha: '',
        summDiv: 0,
        free_drive: 0,
        addrList: [],
        pointList: [],
        openPayForm: false,
        openConfirmForm: false,
        openMenuCart: false,
        global_checkout: null,
        checkNewOrder: null,
      } satisfies Partial<CartState>;
      const prices = calculateCart({ ...get(), ...next });
      set({ ...next, ...prices });
      get().setCartLocalStorage();
      if (
        !reconciled.removed.length &&
        (reconciled.adjusted ||
          quantitiesChanged(reconciled.items, prices.items))
      ) {
        notifyAdjustment();
      }
      return reconciled.removed;
    },

    // сохранить заполненные/выбранные данные корзины в localStorage
    setCartLocalStorage: (opts = { touch: true }) => {
      if (typeof window === 'undefined') return;

      const { token } = stores.header.getState();
      const savedToken = getLocalStorageItem('token') || Cookies.get('token');
      const cityState = stores.cities.getState();
      const city =
        cityState.thisCityList.find(
          (item) => item?.link === cityState.thisCity
        ) || getLocalStorageJson('setCity');
      // В другой вкладке уже сменился аккаунт или проверка сохранённой сессии ещё идёт.
      if (savedToken && savedToken !== token) {
        if (token) return;
        const saved = getLocalStorageJson<StoredCart>('setCart');
        if (
          saved?.checkoutOwner === checkoutOwnerKey(savedToken) &&
          saved.city?.link === city?.link &&
          !expiredCheckout(saved)
        ) {
          if (!opts.touch) return;
          setLocalStorageItem(
            'setCart',
            JSON.stringify({ ...saved, items: get().items })
          );
          return;
        }
      }

      // прошлый updatedAt (чтобы при touch:false не обновлять корзину)
      let prevUpdatedAt = get().cartUpdatedAt || 0;

      if (!prevUpdatedAt) {
        try {
          const prev = getLocalStorageJson<StoredCart>('setCart');
          prevUpdatedAt = Number(prev?.updatedAt || 0);
        } catch {}
      }

      const updatedAt = opts?.touch ? Date.now() : prevUpdatedAt || Date.now();

      set({ cartUpdatedAt: updatedAt });

      const data = {
        updatedAt,
        city,
        items: get().items,
        ...(token && {
          checkoutOwner: checkoutOwnerKey(token),
          sdacha: get().sdacha,
          summDiv: get().summDiv,
          comment: get().comment,
          typePay: get().typePay,
          orderPic: get().orderPic,
          orderAddr: get().orderAddr,
          typeOrder: get().typeOrder,
          dateTimeOrder: get().dateTimeOrder,
        }),
      };

      setLocalStorageItem('setCart', JSON.stringify(data));
    },

    // все товары которые есть на сайте
    setAllItems: (allItems) => {
      const cityExtras = getCityExtras(allItems);
      set({
        allItems,
        cityExtras,
        ...getCartDisplayRows({ ...get(), allItems, cityExtras }),
      });
    },

    getNewPriceItems: async (city) => {
      const catalogRevision = get().cartMapRevision;
      const requestedCity = stores.cities.getState().thisCity;
      const data = {
        type: 'get_page_info' as const,
        city_id: city,
        page: 'zakazy',
      };

      const json = await api('zakazy', data);
      if (
        !json ||
        !hasCartCatalog(json) ||
        get().cartMapRevision !== catalogRevision ||
        stores.cities.getState().thisCity !== requestedCity
      )
        return;

      const allItems = json.all_items;
      const cityExtras = getCityExtras(allItems);
      const reconciled = reconcileCartItems(get().items, allItems);
      const corrected = reconciled.adjusted || reconciled.removed.length > 0;
      const schedule = corrected
        ? { dateTimeOrder: null, timePreOrder: null }
        : {};
      const updates = {
        allItems,
        cityExtras,
        freeItems: json.free_items,
        needDops: json.need_dop,
        ...schedule,
      };
      const next = { ...get(), ...updates, items: reconciled.items };
      const prices = calculateCart(next, 'local');
      set({ ...updates, ...prices });
      if (corrected || quantitiesChanged(reconciled.items, prices.items))
        notifyAdjustment();
      get().setCartLocalStorage({ touch: false });
      const promoName = Cookies.get('promo_name');
      if (promoName) void get().getInfoPromo(promoName, city);
    },

    // все товары которые есть на сайте
    setFreeItems: (freeItems) => {
      set({ freeItems });
    },

    clearCartData: () => {
      clearCheckoutId();
      get().cancelCardPayment();
      get().resetCardPreflight();
      removeLocalStorageItem('setCart');
      removeSessionStorageItem('promo_name');
      Cookies.remove('promo_name');

      const reset = {
        items: [],
        itemsPromo: [],
        promoRequest: null,
        promoInfo: null,
        dateTimeOrder: null,
        timePreOrder: null,
      };
      set({ ...reset, ...calculateCart({ ...get(), ...reset }) });
      get().setCartLocalStorage();
    },

    repeatOrder: (order, mobile = false) => {
      const city = stores.cities.getState().thisCity;
      const header = stores.header.getState();
      const { items, removed, adjusted } = reconcileCartItems(
        order?.order_items ?? [],
        get().allItems
      );
      const source = order?.order;
      const pickup = Number(source?.type_order_) === 2;
      if (
        !city ||
        !source ||
        (!pickup && Number(source.type_order_) !== 1) ||
        !items.length ||
        removed.length
      ) {
        header.setActiveModalAlert(
          true,
          'Не удалось повторить заказ: проверьте доступность и количество товаров.',
          false
        );
        return;
      }

      // У неудачного повтора не должно быть побочных эффектов, включая сброс оплаты.
      const address = pickup ? null : (source.street_info ?? null);
      const cafe = pickup ? (source.pic_info ?? null) : null;
      const checkout = {
        typeOrder: pickup ? ('pic' as const) : ('dev' as const),
        orderPic: cafe,
        orderAddr: address,
        point_id: cafe?.id ?? address?.point_id ?? null,
        summDiv: address?.sum_div ?? 0,
        comment: address ? (source.comment ?? address.comment ?? '') : '',
        sdacha: '',
        typePay: pickup ? { id: 'cash', name: 'В кафе' } : null,
        dateTimeOrder: null,
        timePreOrder: null,
        datePreOrder: null,
        promoInfo: null,
        promoRequest: null,
        addressRequest: null,
      };
      const promoName = source.promo_name?.trim();
      const prices = calculateCart(
        { ...get(), ...checkout, items },
        promoName ? 'restoringPromo' : 'confirmed'
      );
      if (!prices.items.length) {
        header.setActiveModalAlert(
          true,
          'Не удалось повторить заказ: товары больше недоступны.',
          false
        );
        return;
      }

      get().clearCheckoutData({ persist: false });
      get().resetPaidConfirmation();
      clearCardCheckoutRequest(header.token);
      clearPendingSbpOrder();
      removeSessionStorageItem('promo_name');
      Cookies.remove('promo_name');
      set({
        ...checkout,
        ...prices,
        itemsPromo: [],
        pendingSbpOrder: null,
        checkNewOrder: null,
        cardEmbeddedContext: null,
        cardHostedContext: null,
        cardHostedUrl: null,
      });
      get().setCartLocalStorage();
      if (promoName) void get().getInfoPromo(promoName, city);
      stores.profile.getState().closeOrder();
      if (adjusted || quantitiesChanged(items, prices.items))
        notifyAdjustment();
      void stores.profile.getState().saveUserActions('open_card', '', 0);
      if (mobile) {
        reachGoal('open_basket');
        void Router.push('/' + city + '/cart');
      } else {
        header.setActiveBasket(true);
      }
    },
  } satisfies Partial<CartState>;
}
