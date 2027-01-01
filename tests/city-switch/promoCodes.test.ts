import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import type { Promotion } from '@/site/entities/session/types';

const { request, cookies } = vi.hoisted(() => ({
  request: vi.fn<(module: string, data: unknown) => Promise<unknown>>(),
  cookies: new Map<string, string>(),
}));

vi.mock('@/site/shared/api/client', () => ({
  api: request,
  apiAddress: vi.fn(),
  endPaymentFlow: vi.fn(),
}));
vi.mock('js-cookie', () => ({
  default: {
    get: (name: string) => cookies.get(name),
    set: (name: string, value: string) => cookies.set(name, value),
    remove: (name: string) => cookies.delete(name),
  },
}));
vi.mock('zustand/middleware', async (importOriginal) => ({
  ...(await importOriginal<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  setUserIdAll: vi.fn(),
}));
vi.mock('@/site/shared/analytics/createMetrikaTracker', () => ({
  default: () => vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  setContext: vi.fn(),
}));

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
  };
}

const cart = useCartStore.getState;
const promo: Promotion = {
  status_promo: true,
  promo_action: 1,
  promo_text: { true: 'Готово', false: 'Не выполнены условия' },
  limits: {},
  sale: { cat_sale: 3, type_price: 2, count_sale: 20 },
};

function apply(changes: Partial<Promotion> = {}, code = 'SUMMER') {
  request.mockResolvedValueOnce({ ...promo, ...changes });
  return cart().getInfoPromo(code, 'samara');
}

beforeEach(() => {
  request.mockReset();
  cookies.clear();
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
  });
  useProfileStore.setState({ saveUserActions: vi.fn() });
  useCitiesStore.setState({ thisCity: 'samara' });
  useCartStore.setState(useCartStore.getInitialState(), true);
  useCartStore.setState({
    allItems: [
      { id: 11, type: 1, cat_id: 4, name: 'Ролл', price: 250 },
      { id: 12, type: 1, cat_id: 14, name: 'Пицца', price: 400 },
      { id: 13, type: 3, cat_id: 7, name: 'Соус', price: 50 },
      { id: 14, type: 4, cat_id: 11, name: 'Напиток', price: 100 },
    ],
    items: [
      { item_id: 11, count: 2, one_price: 250, all_price: 500, cat_id: 4 },
      { item_id: 12, count: 1, one_price: 400, all_price: 400, cat_id: 14 },
      { item_id: 13, count: 1, one_price: 50, all_price: 50, cat_id: 7 },
      { item_id: 14, count: 1, one_price: 100, all_price: 100, cat_id: 11 },
    ],
    itemsCount: 5,
    allPriceWithoutPromo: 1050,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Применение промокода в корзине', () => {
  it('проверяет код только после выбора города', async () => {
    useCitiesStore.setState({ thisCity: null });
    expect(await cart().getInfoPromo('SUMMER', null)).toMatchObject({
      st: false,
      text: expect.stringContaining('город'),
    });
    expect(request).not.toHaveBeenCalled();
    expect(useProfileStore.getState().saveUserActions).not.toHaveBeenCalled();

    useCitiesStore.setState({ thisCity: 'togliatti' });
    request.mockResolvedValueOnce(promo);
    expect((await cart().getInfoPromo('SUMMER', null)).st).toBe(true);
    expect(request).toHaveBeenCalledWith('cart', {
      type: 'get_promo',
      city_id: 'togliatti',
      promo_name: 'SUMMER',
    });
  });

  it('объединяет параллельные проверки одного кода и записывает одно событие', async () => {
    const first = apply();
    const next = cart().getInfoPromo(' SUMMER ', 'samara');
    const [a, b] = await Promise.all([first, next]);
    expect(a.st).toBe(true);
    expect(b).toEqual(a);
    expect(request).toHaveBeenCalledTimes(1);
    expect(
      useProfileStore.getState().saveUserActions
    ).toHaveBeenCalledExactlyOnceWith('check_promo', 'SUMMER');
    await apply();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('не записывает удаление, если в корзине не было кода', async () => {
    await cart().getInfoPromo('', 'samara');
    expect(useProfileStore.getState().saveUserActions).not.toHaveBeenCalled();
  });

  it.each([
    { cat_sale: 1, sale_action: ['12'], total: 970 },
    { cat_sale: 2, sale_action: [4], total: 950 },
    { cat_sale: 3, total: 870 },
    { cat_sale: 4, total: 1040 },
    { cat_sale: 5, total: 970 },
    { cat_sale: 7, total: 840 },
  ])(
    'применяет процентную скидку к группе $cat_sale один раз',
    async ({ cat_sale, sale_action, total }) => {
      const result = await apply(
        {
          sale: { cat_sale, sale_action, type_price: '2', count_sale: '20' },
        },
        ' SUMMER '
      );
      expect(request).toHaveBeenCalledWith('cart', {
        type: 'get_promo',
        city_id: 'samara',
        promo_name: 'SUMMER',
      });
      expect(result).toEqual({ st: true, text: 'Готово' });
      expect(cart().checkPromo).toEqual(result);
      expect(cart().allPrice).toBe(total);
      expect(cookies.get('promo_name')).toBe('SUMMER');
      expect(window.sessionStorage.getItem('promo_name')).toBe('SUMMER');
      cart().promoCheck();
      expect(cart().allPrice).toBe(total);
      expect(cart().allPriceWithoutPromo).toBe(1050);
    }
  );

  it('распределяет фиксированную скидку с остатком по нескольким блюдам', async () => {
    await apply({ sale: { cat_sale: 3, type_price: 1, count_sale: 550 } });
    expect(cart().items.map((item) => item.all_price)).toEqual([
      1, 350, 50, 100,
    ]);
    expect(cart().allPrice).toBe(501);
  });

  it('пересчитывает спеццену при изменении количества без повторного запроса', async () => {
    await apply({
      promo_action: 3,
      items_on_price: [{ id: '11', price: 100 }],
    });
    expect(cart().allPrice).toBe(750);
    cart().plus(11);
    expect(cart().allPrice).toBe(850);
    cart().minus(11);
    expect(cart().allPrice).toBe(750);
    expect(request).toHaveBeenCalledTimes(1);
    await cart().getInfoPromo('', 'samara');
    expect(cart().items[0]).not.toHaveProperty('new_one_price');
    expect(cart().allPrice).toBe(1050);
    expect(cart().checkPromo).toBeNull();
    expect(cookies.has('promo_name')).toBe(false);
    expect(window.sessionStorage.getItem('promo_name')).toBeNull();
  });

  it.each([
    { city: 'samara', pizza: '626', set: '1487', price: 2113 },
    { city: 'togliatti', pizza: '607', set: '1446', price: 2053 },
  ])(
    'считает набор с ценами в строках, $city',
    async ({ city, pizza, set, price }) => {
      useCitiesStore.setState({ thisCity: city });
      const offer: Promotion = {
        promo_action: 2,
        limits: {},
        status_promo: true,
        sale: [],
        items_on_price: [],
        items_add: [
          { item_id: 12, count: 1, price: pizza },
          { item_id: 11, count: 1, price: set },
        ],
      };
      request.mockResolvedValueOnce(offer);
      await cart().getInfoPromo('МАМБО', city);
      expect(cart()).toMatchObject({
        allPrice: 1050 + price,
        itemsCount: 7,
        checkPromo: { st: true },
      });
      await cart().getInfoPromo('', city);
      expect(cart()).toMatchObject({
        allPrice: 1050,
        itemsCount: 5,
        itemsWithPromo: [],
      });
    }
  );

  it('не применяет набор частично, если одного блюда нет в каталоге', async () => {
    const result = await apply({
      promo_action: 2,
      items_add: [
        { item_id: 12, count: 1, price: '200' },
        { item_id: 99, count: 1, price: '100' },
      ],
    });
    expect(result.st).toBe(false);
    expect(cart()).toMatchObject({
      allPrice: 1050,
      itemsCount: 5,
      itemsWithPromo: [],
    });
  });

  it('обновляет подарок, сумму без скидки, счётчик и бесплатную доставку при смене способа получения', async () => {
    await apply({
      promo_action: '2',
      items_add: [{ item_id: 11, count: 2, price: 1 }],
      limits: { type_order: '2', free_drive: '1' },
    });
    expect(cart().checkPromo?.st).toBe(false);
    cart().setTypeOrder(true);
    expect(cart().itemsWithPromo).toMatchObject([
      { item_id: 11, count: 2, disabled: true },
    ]);
    expect(cart()).toMatchObject({
      itemsCount: 7,
      free_drive: 1,
      allPrice: 1051,
      allPriceWithoutPromo: 1550,
    });
    cart().setTypeOrder(false);
    expect(cart()).toMatchObject({
      checkPromo: { st: false },
      itemsCount: 5,
      free_drive: 0,
      allPrice: 1050,
      allPriceWithoutPromo: 1050,
      itemsWithPromo: [],
    });
  });

  it('учитывает бесплатную доставку по адресу и промокоду независимо', async () => {
    await apply({ limits: { free_drive: 1 } });
    cart().setAddrDiv({ id: 1, free_drive: 0 });
    cart().setFreeDrive(0);
    expect(cart().free_drive).toBe(1);
    cart().setAddrDiv({ id: 2, free_drive: 1 });
    await cart().getInfoPromo('', 'samara');
    expect(cart().free_drive).toBe(1);
    cart().setTypeOrder(true);
    expect(cart().free_drive).toBe(0);
    cart().setTypeOrder(false);
    expect(cart().free_drive).toBe(1);
    cart().setAddrDiv(null);
    expect(cart().free_drive).toBe(0);
    cart().setFreeDrive(Number.NaN);
    expect(cart().free_drive).toBe(0);
  });

  it('не подтверждает подарок, если его нет в каталоге выбранного города', async () => {
    const result = await apply({
      promo_action: 2,
      items_add: [{ item_id: 999, count: 1, price: 0 }],
    });
    expect(result.st).toBe(false);
    expect(cart().itemsWithPromo).toEqual([]);
  });

  it('проверяет границы суммы и обязательные позиции до применения скидки', async () => {
    const result = await apply({
      limits: { summ: { min: '1050', max: '1300' }, items: ['11', 12] },
    });
    expect(result.st).toBe(true);
    cart().minus(11);
    expect(cart().checkPromo?.text).toContain('не хватает суммы');
    expect(cart().allPrice).toBe(800);
    cart().plus(11);
    cart().plus(11);
    expect(cart().checkPromo?.st).toBe(true);
    cart().plus(11);
    expect(cart().checkPromo?.text).toContain('слишком большая');
    cart().minus(12);
    expect(cart().allPrice).toBe(1150);
    expect(cart().checkPromo).toEqual({
      st: false,
      text: 'Не выполнены условия',
    });
  });

  it('проверяет дату, день недели и время выбранного предзаказа', async () => {
    cart().setDataTimeOrder({ date: '2026-12-28', id: '12:00' });
    const result = await apply({
      limits: {
        date: { min: '2026-12-28', max: '2026-12-29' },
        time: { min: '12:00', max: '13:00' },
        dows: { 1: 1, 2: 0 },
      },
    });
    expect(result.st).toBe(true);
    cart().setDataTimeOrder({ date: '2026-12-28', id: '13:01' });
    expect(cart().checkPromo?.st).toBe(false);
    cart().setDataTimeOrder({ date: '2026-12-29', id: '12:30' });
    expect(cart().checkPromo?.text).toContain('дни работы');
    cart().setDataTimeOrder({ date: '2026-12-30', id: '12:30' });
    expect(cart().checkPromo?.st).toBe(false);
    cart().setDataTimeOrder({ date: '2026-12-28', id: '13:00' });
    expect(cart().checkPromo?.st).toBe(true);
  });

  it.each([{ type_order: 4 }, { only_kassa: '1' }])(
    'отклоняет акцию только для кафе %o',
    async (limits) => {
      expect((await apply({ limits })).st).toBe(false);
      expect(cart().allPrice).toBe(1050);
    }
  );
});

describe('Синхронизация промокода с сервером', () => {
  it.each([
    { type: 2, promoName: 'SUMMER', free_drive: 1 },
    { type: 3, promoName: '', free_drive: 0 },
  ])(
    'передаёт в оформление только проверенный в текущей вкладке код, тип $type',
    async ({ type, promoName, free_drive }) => {
      vi.useFakeTimers();
      cart().setTypeOrder(true);
      cart().setPoint({ id: 8 });
      await apply({ limits: { type_order: type, free_drive: 1 } });
      cookies.set('promo_name', 'OTHER_TAB');
      request.mockResolvedValue({
        st: false,
        text: 'Тест без оформления заказа',
      });
      await cart().createOrder('test-token', 'samara');
      expect(request).toHaveBeenCalledWith(
        'cart',
        expect.objectContaining({
          type: 'create_order_pre',
          typeOrder: 1,
          promoName,
          free_drive,
        })
      );
      vi.runOnlyPendingTimers();
    }
  );

  it.each([
    { st: false, text: 'Уже использован' },
    { status_promo: false, promo_text: { false: 'Отклонён' } },
    { status_promo: true },
  ])(
    'удаляет ранее применённый код при отказе или неполном ответе %o',
    async (response) => {
      await apply({ limits: { free_drive: 1 } });
      request.mockResolvedValueOnce(response);
      const result = await cart().getInfoPromo('SUMMER', 'samara');
      expect(result.st).toBe(false);
      expect(cart()).toMatchObject({
        promoInfo: null,
        checkPromo: result,
        free_drive: 0,
        allPrice: 1050,
      });
      expect(cookies.has('promo_name')).toBe(false);
      expect(window.sessionStorage.getItem('promo_name')).toBeNull();
    }
  );

  it('при сетевом сбое повторно проверяет правила только того же кода', async () => {
    await apply();
    request.mockResolvedValueOnce({ st: false, transport_error: true });
    expect(await cart().getInfoPromo('SUMMER', 'samara')).toMatchObject({
      st: false,
      reason: 'unavailable',
    });
    expect(cart().checkPromo).toMatchObject({
      st: true,
      reason: 'unavailable',
    });
    expect(cart().allPrice).toBe(870);
    cart().setDataTimeOrder({ date: '2026-12-28', id: '12:00' });
    expect(cart().checkPromo).toMatchObject({
      st: true,
      reason: 'unavailable',
    });
    request.mockRejectedValueOnce(new Error('offline'));
    expect(await cart().getInfoPromo('OTHER', 'samara')).toMatchObject({
      st: false,
      code: 'OTHER',
      reason: 'unavailable',
    });
    cart().promoCheck();
    expect(cart().checkPromo).toMatchObject({
      st: false,
      code: 'OTHER',
      reason: 'unavailable',
    });
    expect(cart().allPrice).toBe(1050);
    expect(cookies.has('promo_name')).toBe(false);
  });

  it('после восстановления пересчитывает скидку по текущим ценам города', async () => {
    useCitiesStore.setState({
      thisCityList: [{ id: 1, link: 'samara', name: 'Самара' }],
    });
    await apply();
    const saved = window.localStorage.getItem('setCart');
    expect(saved).toBeTruthy();
    useCartStore.setState({
      items: [],
      promoInfo: null,
      checkPromo: null,
      allPrice: 0,
      allItems: cart().allItems.map((item) =>
        item.id === 11 ? { ...item, price: 300 } : item
      ),
    });
    request.mockResolvedValueOnce(promo);
    cart().getCartLocalStorage();
    await vi.waitFor(() => expect(cart().checkPromo?.st).toBe(true));
    expect(cart().allPrice).toBe(950);
    expect(cart().allPriceWithoutPromo).toBe(1150);
  });

  it.each([
    'замена',
    'удаление',
    'смена города',
    'смена аккаунта',
    'очистка корзины',
  ])('игнорирует запоздалый ответ после действия «%s»', async (action) => {
    useHeaderStoreNew.setState({ token: 'first' });
    let finish: (value: Promotion) => void = () => {
      throw new Error('Запрос не отправлен');
    };
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    const first = cart().getInfoPromo('FIRST', 'samara');
    if (action === 'замена') await apply();
    if (action === 'удаление') await cart().getInfoPromo('', 'samara');
    if (action === 'смена города')
      useCitiesStore.setState({ thisCity: 'togliatti' });
    if (action === 'смена аккаунта')
      useHeaderStoreNew.setState({ token: 'second' });
    if (action === 'очистка корзины') cart().clearCartData();
    finish({ ...promo, limits: { free_drive: 1 } });
    expect(await first).toMatchObject({ st: false, reason: 'stale' });
    expect(cookies.get('promo_name')).toBe(
      action === 'замена' ? 'SUMMER' : undefined
    );
    expect(cart().free_drive).toBe(0);
  });
});
