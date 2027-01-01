import { createWithEqualityFn } from 'zustand/traditional';
import type { StoreApi } from 'zustand';
import { shallow } from 'zustand/shallow';
import { persist, createJSONStorage } from 'zustand/middleware';
import { setMetrikaCityProvider } from '@/site/shared/analytics/metrikaCity';
import { observeSession, leaveAccount } from './model/sessionTransitions';
import { createHeaderModel, type HeaderState } from './model/header';
import { createCartModel, type CartState } from './model/cart';
import { createContactsModel } from './model/contacts';
import { createProfileModel, type ProfileState } from './model/profile';
import { createFooterModel } from './model/footer';
import { createCitiesModel, type CitiesState } from './model/cities';
import { createCatalogModel, type CatalogState } from './model/catalog';

// Только отложенное чтение. В момент создания моделей соседние состояния
// ещё не инициализированы. Каждая фабрика получает только нужные ей источники.
const header = { getState: (): HeaderState => useHeaderStoreNew.getState() };
const cart = { getState: (): CartState => useCartStore.getState() };
const cities = { getState: (): CitiesState => useCitiesStore.getState() };
const profile = { getState: (): ProfileState => useProfileStore.getState() };
const catalog = { getState: (): CatalogState => useHomeStore.getState() };

function expireAccount(token: string) {
  leaveAccount(useHeaderStoreNew, useCartStore, useProfileStore, token);
}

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
  createWithEqualityFn(
    createHeaderModel({ cities, cart, profile, expireAccount }),
    shallow
  )
);

export const useCartStore = bindStore(
  'cart',
  createWithEqualityFn(
    createCartModel({ cities, header, profile, cart, catalog }),
    shallow
  )
);

export const useContactStore = bindStore(
  'contact',
  createWithEqualityFn(createContactsModel({ header }), shallow)
);

export const useProfileStore = bindStore(
  'profile',
  createWithEqualityFn(
    persist(createProfileModel({ header, cities, cart }), {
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
  createWithEqualityFn(
    createCatalogModel({ cities, header, cart, catalog, profile }),
    shallow
  )
);

setMetrikaCityProvider(() => useCitiesStore.getState().thisCity);

// HMR сохраняет экземпляры, поэтому сначала снимаем прежние подписки.
hotStores?.unsubscribe?.();
const unsubscribe = observeSession({
  header: useHeaderStoreNew,
  cities: useCitiesStore,
  cart: useCartStore,
  profile: useProfileStore,
  footer: useFooterStore,
});
if (hotStores) hotStores.unsubscribe = unsubscribe;
