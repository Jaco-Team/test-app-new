import type { CartCatalogPorts } from './ports';
import Cookies from 'js-cookie';
import { api } from '@/site/shared/api/client';
import { getLocalStorageJson } from '@/site/shared/lib/browserStorage';
import {
  getCartDisplayRows,
  getCityExtras,
} from '@/site/shared/lib/cartExtras';
import { hasCartCatalog, reconcileCartItems } from '@/site/shared/lib/cityCart';
import {
  calculateCart,
  quantitiesChanged,
  quantityNotice,
} from './cartCalculation';
import { readStoredCart, expiredCheckout } from './cartPersistence';
import type { CartState, CartContext } from './cart';

export function createCartCatalog({
  set,
  get,
  stores,
}: CartContext<CartCatalogPorts>) {
  function notifyAdjustment() {
    stores.header.getState().setActiveModalAlert(true, quantityNotice, false);
  }

  return {
    suspendCartCatalog: (options) => {
      const state = get();
      const empty = {
        pendingCatalogItems: state.pendingCatalogItems ?? state.items,
        // Каталог может появиться позднее, в том числе после повторного запроса.
        pendingCatalogCheckoutReset:
          Boolean(options?.checkoutReset) || state.pendingCatalogCheckoutReset,
        items: [],
        allItems: [],
        freeItems: [],
        needDops: [],
        cityExtras: [],
        promoInfo: null,
        checkPromo: null,
        itemsPromo: [],
        promoRequest: null,
      };
      set({ ...empty, ...calculateCart({ ...state, ...empty }) });
    },

    // Восстановление корзины по каталогу города из текущего маршрута.
    getCartLocalStorage: (options) => {
      const state = get();
      const { allItems, pendingCatalogItems } = state;
      if (!Array.isArray(allItems) || allItems.length === 0) return;

      const cityLink =
        stores.cities.getState().thisCity ||
        getLocalStorageJson('setCity')?.link;
      if (!cityLink) return;

      const saved = !state.cartStorageFailed ? readStoredCart() : null;
      if (!saved && !pendingCatalogItems && !state.items.length) return;
      const cart =
        saved && Array.isArray(saved.items)
          ? saved
          : {
              city: { link: cityLink },
              items: pendingCatalogItems ?? state.items,
              updatedAt: state.cartUpdatedAt,
              cartRevision: state.cartRevision,
            };
      const changedCity = cityLink !== cart?.city?.link;
      const reconciled = reconcileCartItems(cart.items ?? [], allItems);
      const promoName = Cookies.get('promo_name')?.trim();
      const differentPromo =
        changedCity || get().promoInfo?.promo_name !== promoName;
      set({
        cartUpdatedAt: Number(cart.updatedAt) || 0,
        cartRevision: cart.cartRevision || '',
        ...(differentPromo && {
          promoInfo: null,
          checkPromo: null,
          itemsPromo: [],
          promoRequest: null,
        }),
        ...(changedCity && { addrList: [], pointList: [] }),
      });

      if (changedCity || expiredCheckout(Number(cart.updatedAt))) {
        if (!options?.checkoutReset && !state.pendingCatalogCheckoutReset)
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
      set({
        ...schedule,
        ...prices,
        pendingCatalogItems: null,
        pendingCatalogCheckoutReset: false,
      });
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

    applyCityCatalog: (catalog, options) => {
      // При прямом обновлении каталога подписка на смену города не срабатывает.
      if (!options?.checkoutReset) get().resetCheckoutSession();
      const saved = readStoredCart();
      const current = get().pendingCatalogItems ?? get().items;
      const sourceItems =
        current.length || get().cartStorageFailed ? current : saved?.items;
      const reconciled = reconcileCartItems(
        sourceItems ?? [],
        catalog.all_items
      );

      const next = {
        pendingCatalogItems: null,
        pendingCatalogCheckoutReset: false,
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
      const pending = get().pendingCatalogItems;
      const requestedCity = stores.cities.getState().thisCity;
      if (city !== requestedCity) return;
      const data = {
        type: 'get_page_info' as const,
        city_id: city,
        page: 'menu',
      };

      const json = await api('home', data);
      if (
        !json ||
        !hasCartCatalog(json) ||
        get().pendingCatalogItems !== pending ||
        get().cartMapRevision !== catalogRevision ||
        stores.cities.getState().thisCity !== requestedCity
      )
        return;

      const allItems = json.all_items;
      if (pending) {
        get().setAllItems(allItems);
        get().setFreeItems(json.free_items);
        get().setNeedDops(json.need_dop);
        get().getCartLocalStorage();
        return;
      }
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
  } satisfies Partial<CartState>;
}
