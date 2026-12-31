import { createWithEqualityFn } from 'zustand/traditional';
import type { StoreApi } from 'zustand';
import { shallow } from 'zustand/shallow';
import { persist, createJSONStorage } from 'zustand/middleware';
import { setMetrikaCityProvider } from '@/site/shared/analytics/metrikaCity';
import { clearPendingSbpOrder } from '@/site/shared/lib/sbpPayment';
import {
  clearCardCheckoutRequest,
  readCardCheckoutRequest,
} from '@/site/shared/lib/cardCheckout';
import type { Stores } from './model/contracts';
import { createHeaderModel } from './model/header';
import { createCartModel } from './model/cart';
import { createContactsModel } from './model/contacts';
import { createPromotionsModel } from './model/promotions';
import { createProfileModel } from './model/profile';
import { createFooterModel } from './model/footer';
import { createCitiesModel } from './model/cities';
import { createCatalogModel } from './model/catalog';

// Не вызываем селекторы до сборки всех моделей. Соседние состояния читаются
// только в обработчиках, без кольцевых импортов между модулями.
const stores: Stores = {
  get header() {
    return useHeaderStoreNew;
  },
  get cart() {
    return useCartStore;
  },
  get contacts() {
    return useContactStore;
  },
  get promotions() {
    return useAkciiStore;
  },
  get profile() {
    return useProfileStore;
  },
  get footer() {
    return useFooterStore;
  },
  get cities() {
    return useCitiesStore;
  },
  get catalog() {
    return useHomeStore;
  },
};

type Selector<S> = <const T>(
  pick: (state: S) => T,
  equal?: (a: T, b: T) => boolean
) => T;
type HotStores = Record<string, unknown> & { unsubscribe?: () => void };
const scope = globalThis as typeof globalThis & {
  __JACO_HOT_STORES__?: HotStores;
};
const hotStores: HotStores | null =
  process.env.NODE_ENV === 'production'
    ? null
    : (scope.__JACO_HOT_STORES__ ??= {});

// Сохраняем тип кортежа для селекторов вида state => [state.value, state.change].
function bindStore<S extends StoreApi<unknown>>(key: string, store: S) {
  const instance = hotStores ? (hotStores[key] ??= store) : store;
  return instance as Selector<ReturnType<S['getState']>> & S;
}

export const useHeaderStoreNew = bindStore(
  'header',
  createWithEqualityFn(createHeaderModel(stores), shallow)
);

export const useCartStore = bindStore(
  'cart',
  createWithEqualityFn(createCartModel(stores), shallow)
);

export const useContactStore = bindStore(
  'contact',
  createWithEqualityFn(createContactsModel(stores), shallow)
);

export const useAkciiStore = bindStore(
  'akcii',
  createWithEqualityFn(createPromotionsModel(stores), shallow)
);

export const useProfileStore = bindStore(
  'profile',
  createWithEqualityFn(
    persist(createProfileModel(stores), {
      name: 'profile',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ dataOrder: state.dataOrder }),
    }),
    shallow
  )
);

export const useFooterStore = bindStore(
  'footer',
  createWithEqualityFn(createFooterModel(), shallow)
);

export const useCitiesStore = bindStore(
  'cities',
  createWithEqualityFn(createCitiesModel(), shallow)
);

export const useHomeStore = bindStore(
  'home',
  createWithEqualityFn(createCatalogModel(stores), shallow)
);

setMetrikaCityProvider(() => useCitiesStore.getState().thisCity);

// Смена аккаунта/города инвалидирует ответы уже отправленных запросов.
hotStores?.unsubscribe?.();
const stopAccount = useHeaderStoreNew.subscribe((state, previous) => {
  if (state.token === previous.token || !previous.token) return;
  useCartStore.getState().resetCheckoutSession(previous.token);
  useHeaderStoreNew.setState({
    openModalSelectAddress: false,
    chooseAddrStreet: [],
    openBasket: false,
    isShowLoad: false,
  });
  useCartStore.getState().resetPaidConfirmation();
  clearPendingSbpOrder();
  useCartStore.setState({ pendingSbpOrder: null });
  useProfileStore.getState().resetProfileSession();
});
const stopCity = useCitiesStore.subscribe((state, previous) => {
  if (!previous.thisCity || state.thisCity === previous.thisCity) return;
  useCartStore.getState().resetCheckoutSession();
  useCartStore.getState().pausePaidConfirmation();
  useProfileStore.getState().resetProfileSession();
});

const stopCart = useCartStore.subscribe((state, previous) => {
  if (
    state.paidConfirmationState === previous.paidConfirmationState ||
    !['confirmed', 'canceled'].includes(state.paidConfirmationState)
  )
    return;
  const token = useHeaderStoreNew.getState().token;
  const request = readCardCheckoutRequest(token);
  if (
    request?.reference &&
    request.reference.orderId === state.pendingPaidOrder?.orderId &&
    request.reference.pointId === state.pendingPaidOrder?.pointId
  )
    clearCardCheckoutRequest(token);
});

// При горячем обновлении модуля экземпляры остаются прежними,
// поэтому предыдущие обработчики нужно снять до новой подписки.
if (hotStores) {
  hotStores.unsubscribe = () => {
    stopAccount();
    stopCity();
    stopCart();
  };
}
