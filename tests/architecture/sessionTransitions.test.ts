import { afterEach, expect, test, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useFooterStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { commitCity } from '@/site/features/city/model/commitCity';
import { syncPageCart } from '@/site/features/city/model/useCityPage';
import { switchCity } from '@/site/features/city/model/switchCity';
import { api } from '@/site/shared/api/client';
import { siteApiMock } from '../shared/siteApiMock';

vi.mock('zustand/middleware', async (original) => ({
  ...(await original<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));
vi.mock('@/site/shared/api/client', () => ({
  api: vi.fn(),
  apiAddress: vi.fn(),
  endPaymentFlow: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
}));

const cities = [
  { link: 'samara', name: 'Самара' },
  { link: 'togliatti', name: 'Тольятти' },
];

afterEach(() => {
  useHeaderStoreNew.setState(useHeaderStoreNew.getInitialState(), true);
  useCitiesStore.setState(useCitiesStore.getInitialState(), true);
  useProfileStore.setState(useProfileStore.getInitialState(), true);
  useCartStore.setState(useCartStore.getInitialState(), true);
  useFooterStore.setState(useFooterStore.getInitialState(), true);
});

test('выбор города и смена покупателя однократно закрывают свои процессы', () => {
  const events: string[] = [];
  const cart = useCartStore.getState();
  const profile = useProfileStore.getState();
  useCartStore.setState({
    resetCheckoutSession(token) {
      events.push('оформление ' + (token ?? 'город'));
      cart.resetCheckoutSession(token);
    },
    pausePaidConfirmation() {
      events.push('пауза');
      cart.pausePaidConfirmation();
    },
    resetPaidConfirmation() {
      events.push('сброс');
      cart.resetPaidConfirmation();
    },
  });
  useProfileStore.setState({
    resetProfileSession() {
      events.push('профиль');
      profile.resetProfileSession();
    },
  });
  useHeaderStoreNew.setState({ token: 'A' });
  expect(commitCity('samara', cities)).toEqual({
    changed: true,
    checkoutReset: false,
  });
  expect(useFooterStore.getState().linksCity).toBe('samara');
  expect(events).toEqual([]);

  const published = vi.fn();
  const unsubscribe = useCitiesStore.subscribe(published);
  const destroy = vi.fn();
  useCartStore.setState({
    global_checkout: { destroy },
    comment: 'Старый адрес',
  });
  const change = commitCity('togliatti', cities);
  expect(change).toEqual({ changed: true, checkoutReset: true });
  useCartStore.getState().applyCityCatalog({ all_items: [] }, change);
  expect(commitCity('togliatti', cities).changed).toBe(false);
  unsubscribe();
  expect(published).toHaveBeenCalledTimes(1);
  expect(published.mock.calls[0][0]).toMatchObject({
    thisCity: 'togliatti',
    thisCityRu: 'Тольятти',
    thisCityList: cities,
  });
  expect(useFooterStore.getState().linksCity).toBe('togliatti');
  expect(events).toEqual(['оформление город', 'пауза', 'профиль']);
  expect(destroy).toHaveBeenCalledTimes(1);
  expect(useCartStore.getState()).toMatchObject({
    cardPaymentRevision: cart.cardPaymentRevision + 1,
    comment: '',
  });
  expect(useProfileStore.getState().sessionRevision).toBe(
    profile.sessionRevision + 1
  );

  events.length = 0;
  useHeaderStoreNew.setState({ openBasket: true, token: 'B' });
  useHeaderStoreNew.setState({ token: 'B' });
  expect(events).toEqual(['оформление A', 'сброс', 'профиль']);
  expect(useHeaderStoreNew.getState().openBasket).toBe(false);
  expect(useCartStore.getState().cardPaymentRevision).toBe(
    cart.cardPaymentRevision + 2
  );
  expect(useProfileStore.getState().sessionRevision).toBe(
    profile.sessionRevision + 2
  );
});

test('поздняя загрузка каталога после смены города не отменяет оплату повторно', () => {
  commitCity('samara', cities);
  const revision = useCartStore.getState().cardPaymentRevision;
  const transition = commitCity('togliatti', cities);
  syncPageCart({}, transition.changed, transition.checkoutReset);
  syncPageCart({}, false);
  expect(useCartStore.getState().pendingCatalogItems).toEqual([]);
  syncPageCart(
    {
      all_items: [{ id: 11, price: 250 }],
      free_items: [],
      need_dop: {},
    },
    false
  );
  expect(useCartStore.getState()).toMatchObject({
    pendingCatalogItems: null,
    cardPaymentRevision: revision + 1,
  });
});

test('запоздавшая навигация не заменяет город и каталог после перехода туда и обратно', async () => {
  commitCity('samara', cities);
  siteApiMock(api).mockResolvedValueOnce({
    page: { title: 'Тольятти' },
    cities,
    all_items: [{ id: 11, price: 250 }],
    free_items: [],
    need_dop: {},
  });
  const replace = vi.fn(async () => {
    commitCity('togliatti', cities);
    commitCity('samara', cities);
    useCartStore.getState().setAllItems([{ id: 12, price: 300 }]);
    return true;
  });
  const switched = await switchCity(cities[1], {
    isReady: true,
    asPath: '/samara/cart',
    replace,
  });
  expect(replace).toHaveBeenCalledOnce();
  expect(switched).toBe(false);
  expect(useCitiesStore.getState().thisCity).toBe('samara');
  expect(useCartStore.getState().allItems).toEqual([{ id: 12, price: 300 }]);
  expect(useHeaderStoreNew.getState().isShowLoad).toBe(false);
});
