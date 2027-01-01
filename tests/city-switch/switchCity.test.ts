import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Product } from '@/site/entities/session/types';
import type { ActionRequest } from '@/site/shared/api/client';

const api = vi.hoisted(() =>
  vi.fn<
    (module: string, data: ActionRequest<'get_page_info'>) => Promise<unknown>
  >()
);
const cookieJar = vi.hoisted(() => new Map<string, string>());

vi.mock('js-cookie', () => ({
  default: {
    get: vi.fn((key: string) => cookieJar.get(key)),
    set: vi.fn((key: string, value: string) => cookieJar.set(key, value)),
    remove: vi.fn((key: string) => cookieJar.delete(key)),
  },
}));
vi.mock('../../site/shared/api/client', () => ({
  api,
  apiAddress: vi.fn(),
}));
vi.mock('../../site/shared/analytics/createMetrikaTracker', () => ({
  default: () => vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  setUserIdAll: vi.fn(),
}));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  getClientNetworkContext: vi.fn(),
}));
vi.mock('zustand/middleware', async (importOriginal) => ({
  ...(await importOriginal<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));

import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
} from '../../site/entities/session';
import {
  isCitySwitchActive,
  switchCity,
} from '../../site/features/city/model/switchCity';

const cities = {
  samara: { name: 'Самара', link: 'samara' },
  togliatti: { name: 'Тольятти', link: 'togliatti' },
};
const products = {
  samara: [
    { id: 10, name: 'Ролл Самара', link: 'roll', price: 200 },
    { id: 20, name: 'Только Самара', link: 'samara-only', price: 300 },
  ],
  togliatti: [{ id: 10, name: 'Ролл Тольятти', link: 'roll', price: 250 }],
};
type City = keyof typeof cities;
const catalog = (city: City) => ({
  page: { title: city },
  cats: [{ link: 'rolly' }],
  cities: Object.values(cities),
  all_items: products[city],
  free_items: [],
  need_dop: {},
});

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
  };
}

const alert = vi.fn();
const loading = vi.fn();
const router = (
  path = '/samara/cart?utm_source=A%2FB&utm_source=two#basket'
) => ({
  isReady: true,
  asPath: path,
  replace: vi.fn().mockResolvedValue(true),
});

function seedCart(city: City, items: Product[]) {
  const state = {
    city: cities[city],
    updatedAt: Date.now(),
    items,
    orderAddr: { id: 123 },
    orderPic: { id: 4 },
    typePay: { id: 'card', name: 'Картой' },
    typeOrder: 'pic' as const,
    dateTimeOrder: { name: 'Завтра', id: '12:00' },
  };
  window.localStorage.setItem('setCart', JSON.stringify(state));
  useCartStore.setState({
    items,
    allItems: products[city],
    orderAddr: state.orderAddr,
    orderPic: state.orderPic,
    typePay: state.typePay,
    typeOrder: state.typeOrder,
    dateTimeOrder: state.dateTimeOrder,
    promoInfo: { status_promo: true },
    getItems: vi.fn(),
    setDataPromoBasket: vi.fn(),
    check_need_dops: vi.fn(),
    promoCheck: vi.fn(),
    getInfoPromo: vi.fn().mockResolvedValue({ st: true, text: '' }),
    clearCheckoutData: vi.fn(),
  });
  useCitiesStore.setState({
    thisCity: city,
    thisCityRu: cities[city].name,
    thisCityList: Object.values(cities),
  });
  window.localStorage.setItem('setCity', JSON.stringify(cities[city]));
  cookieJar.set('city', city);
}

beforeEach(() => {
  vi.clearAllMocks();
  cookieJar.clear();
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
  });
  useCartStore.setState(useCartStore.getInitialState(), true);
  useHeaderStoreNew.setState({ setActiveModalAlert: alert, showLoad: loading });
  api.mockImplementation(async (_module, { city_id }) => {
    if (city_id !== 'samara' && city_id !== 'togliatti')
      throw new Error('Город не найден');
    return catalog(city_id);
  });
});

describe('смена города с корзиной', () => {
  it.each([false, true])(
    'не освобождает виджет до результата перехода, router.replace → %s',
    async (success) => {
      useCitiesStore.setState({
        thisCity: 'samara',
        thisCityRu: 'Самара',
        thisCityList: Object.values(cities),
      });
      cookieJar.set('city', 'samara');
      const widget = { destroy: vi.fn() };
      useCartStore.setState({
        global_checkout: widget,
        items: [{ item_id: 10, count: 1, one_price: 200 }],
        allItems: products.samara,
        openPayForm: true,
        cardPaymentState: 'ready',
      });
      useCartStore.getState().setCartLocalStorage();
      const saved = window.localStorage.getItem('setCart');
      const navigation = router();
      let finish!: (success: boolean) => void;
      navigation.replace.mockReturnValueOnce(
        new Promise<boolean>((resolve) => {
          finish = resolve;
        })
      );
      const switching = switchCity(cities.togliatti, navigation);
      await Promise.resolve();
      expect(isCitySwitchActive('togliatti')).toBe(true);
      expect(useCitiesStore.getState().thisCity).toBe('samara');
      expect(cookieJar.get('city')).toBe('samara');
      expect(window.localStorage.getItem('setCart')).toBe(saved);
      expect(widget.destroy).not.toHaveBeenCalled();
      finish(success);
      expect(await switching).toBe(success);
      expect(isCitySwitchActive()).toBe(false);
      const state = useCartStore.getState();
      expect(widget.destroy).toHaveBeenCalledTimes(success ? 1 : 0);
      expect(state.global_checkout).toBe(success ? null : widget);
      expect(state.openPayForm).toBe(!success);
      expect(state.cardPaymentState).toBe(success ? 'idle' : 'ready');
      expect(useCitiesStore.getState().thisCity).toBe(
        success ? 'togliatti' : 'samara'
      );
    }
  );

  it('при отмене перехода сохраняет правки из другой вкладки', async () => {
    seedCart('samara', [{ item_id: 10, count: 2, one_price: 200 }]);
    const navigation = router();
    const newer = JSON.stringify({ city: cities.samara, items: [] });
    navigation.replace.mockImplementationOnce(async () => {
      window.localStorage.setItem('setCart', newer);
      return false;
    });
    expect(await switchCity(cities.togliatti, navigation)).toBe(false);
    expect(window.localStorage.getItem('setCart')).toBe(newer);
  });

  it.each<[City, City, number]>([
    ['samara', 'togliatti', 250],
    ['togliatti', 'samara', 200],
  ])(
    'пересчитывает цены и сохраняет количество: %s → %s',
    async (from, to, price) => {
      seedCart(from, [
        { item_id: 10, name: 'Старый ролл', count: 3, one_price: 1 },
      ]);
      const navigation = router(`/${from}/cart?utm=A%2FB&utm=second#basket`);

      await expect(switchCity(cities[to], navigation)).resolves.toBe(true);

      expect(api).toHaveBeenCalledWith('home', {
        type: 'get_page_info',
        city_id: to,
        page: 'menu',
      });
      expect(navigation.replace).toHaveBeenCalledWith(
        `/${to}/cart?utm=A%2FB&utm=second#basket`,
        undefined,
        { shallow: false }
      );
      expect(useCartStore.getState().items).toMatchObject([
        { item_id: 10, count: 3, one_price: price, all_price: price * 3 },
      ]);
      expect(useCartStore.getState().allPriceWithoutPromo).toBe(price * 3);
      expect(useCartStore.getState()).toMatchObject({
        orderAddr: null,
        orderPic: 0,
        typePay: null,
        typeOrder: 'dev',
        dateTimeOrder: null,
        promoInfo: null,
      });
      expect(
        JSON.parse(window.localStorage.getItem('setCart') ?? 'null')
      ).toMatchObject({
        city: cities[to],
        items: [{ item_id: 10, count: 3, one_price: price }],
      });
      expect(
        JSON.parse(window.localStorage.getItem('setCity') ?? 'null')
      ).toEqual(cities[to]);
      expect(cookieJar.get('city')).toBe(to);
      expect(loading.mock.calls.at(-1)).toEqual([false]);
    }
  );

  it('удаляет недоступный товар и называет его в уведомлении', async () => {
    seedCart('samara', [
      { item_id: 10, name: 'Ролл', count: 2 },
      { item_id: 20, name: 'Только Самара', count: 1 },
    ]);

    await switchCity(cities.togliatti, router());

    expect(useCartStore.getState().items.map((item) => item.item_id)).toEqual([
      10,
    ]);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringContaining('Только Самара'),
      false
    );
  });

  it('оставляет город, корзину и маршрут при ошибке загрузки каталога', async () => {
    seedCart('samara', [{ item_id: 10, count: 2, one_price: 200 }]);
    const oldCart = window.localStorage.getItem('setCart');
    const navigation = router();
    api.mockRejectedValueOnce(new Error('network'));

    await expect(switchCity(cities.togliatti, navigation)).resolves.toBe(false);

    expect(navigation.replace).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('setCart')).toBe(oldCart);
    expect(useCitiesStore.getState().thisCity).toBe('samara');
    expect(cookieJar.get('city')).toBe('samara');
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringContaining('Не удалось'),
      false
    );
  });

  it('откатывает хранилища и состояние, если переход не состоялся', async () => {
    seedCart('samara', [{ item_id: 10, count: 2, one_price: 200 }]);
    const oldCart = window.localStorage.getItem('setCart');
    const navigation = router();
    navigation.replace.mockRejectedValueOnce(new Error('navigation'));

    await expect(switchCity(cities.togliatti, navigation)).resolves.toBe(false);

    expect(window.localStorage.getItem('setCart')).toBe(oldCart);
    expect(useCitiesStore.getState().thisCity).toBe('samara');
    expect(useCartStore.getState().items[0].one_price).toBe(200);
    expect(cookieJar.get('city')).toBe('samara');
  });

  it.each([
    { all_items: null },
    { all_items: [] },
    { all_items: [{ id: 10, price: null }] },
    { all_items: [{ id: 10, price: 250 }] },
  ])(
    'отклоняет неполный каталог %j, не меняя корзину',
    async ({ all_items }) => {
      seedCart('samara', [{ item_id: 10, count: 2, one_price: 200 }]);
      api.mockResolvedValueOnce({ page: {}, all_items });
      const navigation = router();

      await expect(switchCity(cities.togliatti, navigation)).resolves.toBe(
        false
      );

      expect(navigation.replace).not.toHaveBeenCalled();
      expect(useCartStore.getState().items[0].one_price).toBe(200);
      expect(useCitiesStore.getState().thisCity).toBe('samara');
    }
  );

  it('объединяет два одновременных запроса на переключение', async () => {
    seedCart('samara', [{ item_id: 10, count: 1, one_price: 200 }]);
    let finish: (value: ReturnType<typeof catalog>) => void = () => {
      throw new Error('Запрос не отправлен');
    };
    api.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    const navigation = router();

    const first = switchCity(cities.togliatti, navigation);
    const second = switchCity(cities.togliatti, navigation);
    expect(second).toBe(first);
    finish(catalog('togliatti'));

    await expect(first).resolves.toBe(true);
    expect(api).toHaveBeenCalledTimes(1);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it('сверяет сохранённую корзину с каталогом города из URL', () => {
    seedCart('samara', [{ item_id: 10, count: 2, one_price: 200 }]);
    useCitiesStore.setState({ thisCity: 'togliatti' });
    useCartStore.setState({ allItems: products.togliatti, items: [] });

    useCartStore.getState().getCartLocalStorage();

    expect(useCartStore.getState().items[0]).toMatchObject({
      name: 'Ролл Тольятти',
      count: 2,
      one_price: 250,
      all_price: 500,
    });
    expect(useCartStore.getState().clearCheckoutData).toHaveBeenCalled();
    expect(useCartStore.getState().getInfoPromo).not.toHaveBeenCalled();
  });

  it('меняет количество соуса на одну порцию при повторяющихся строках сохранённого заказа', () => {
    const sauce = { id: 19, cat_id: 7, name: 'Соевый соус', price: 35 };
    seedCart('togliatti', [
      { item_id: 19, count: 1 },
      { item_id: '19', count: 1 },
    ]);
    useCartStore.setState({ allItems: [sauce], items: [] });
    const cart = () => useCartStore.getState();
    cart().getCartLocalStorage();

    const expectCount = (count: number) => {
      expect(cart().itemsCount).toBe(count);
      expect(
        cart().items.reduce((sum, item) => sum + (item.count ?? 0), 0)
      ).toBe(count);
      expect(cart().allPriceWithoutPromo).toBe(count * sauce.price);
    };
    expectCount(2);
    cart().plus(19);
    expectCount(3);
    for (const count of [2, 1, 0]) {
      cart().minus(19);
      expectCount(count);
    }
  });

  it('повторно проверяет промокод для города из URL при восстановлении', () => {
    seedCart('samara', [{ item_id: 10, count: 1, one_price: 200 }]);
    useCitiesStore.setState({ thisCity: 'togliatti' });
    useCartStore.setState({ allItems: products.togliatti, items: [] });
    cookieJar.set('promo_name', 'PROMO');

    useCartStore.getState().getCartLocalStorage();

    expect(useCartStore.getState().getInfoPromo).toHaveBeenCalledWith(
      'PROMO',
      'togliatti'
    );
  });
});
