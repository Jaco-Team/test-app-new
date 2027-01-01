import type { CompactCatalog } from '@/site/shared/api/cartCatalog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { getViewportFlags } from '@/site/shared/lib/breakpoints';
import { syncPageCart } from '@/site/features/city/model/useCityPage';
import { normalizeCounts } from '@stories/widgets/cart/model/summary';
import { cartTotal, checkoutAmounts } from '@/storefront/entities/cart';
import { checkoutOwnerKey } from '@/site/shared/lib/cardCheckout';

const { request, push, cookies } = vi.hoisted(() => ({
  request: vi.fn(),
  push: vi.fn(),
  cookies: new Map<string, string>(),
}));
vi.mock('next/router', () => ({ default: { push } }));
vi.mock('@/site/shared/api/client', () => ({
  api: request,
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
vi.mock('@/site/shared/analytics/metrika', () => ({ reachGoal: vi.fn() }));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));

const cart = useCartStore.getState;
const city = { link: 'samara', name: 'Самара' };
const catalog = [
  { id: 11, type: 1, cat_id: 4, name: 'Ролл', price: 200 },
  { id: 12, type: 1, cat_id: 14, name: 'Пицца', price: 300 },
  ...[17, 237].map((id) => ({ id, type: 3, cat_id: 7, price: 0 })),
  ...[231, 232, 233, 351].map((id) => ({ id, type: 3, cat_id: 7, price: 10 })),
];
const rules = [
  { item_id: 11, dop_item_id: '17', max_count: 1 },
  { item_id: 11, dop_item_id: 237, max_count: 2 },
  { item_id: 12, dop_item_id: 237, max_count: -1 },
];
const slot = { id: '15:00', date: '2027-01-03' };
const delivery = { type_order_: 1, order_id: 10, point_id: 2 };
const paid = [{ item_id: 11, count: 2 }];
const duplicates = [
  { item_id: '231', count: 2 },
  { item_id: 231, count: 4 },
  { item_id: 11, count: 100 },
];
const saved = () => window.localStorage.getItem('setCart');
const setBasket = vi.fn();
const alert = vi.fn();

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: (key: string) => values.delete(key),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  cookies.clear();
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
  });
  useCitiesStore.setState({ thisCity: city.link, thisCityList: [city] });
  useProfileStore.setState({
    saveUserActions: vi.fn(),
    closeOrder: vi.fn(),
    userInfo: { id: 1 },
  });
  useHeaderStoreNew.setState({
    token: 'user',
    setActiveBasket: setBasket,
    setActiveModalAlert: alert,
  });
  useCartStore.setState(useCartStore.getInitialState(), true);
  cart().setAllItems(catalog);
  cart().setFreeItems(rules);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Количество и приборы', () => {
  it('показывает скидку на дополнение без основного блюда во всех итогах', async () => {
    cart().plus(231);
    request.mockResolvedValueOnce({
      status_promo: true,
      promo_action: 1,
      limits: {},
      sale: { cat_sale: 7, type_price: 2, count_sale: 10 },
    });
    await cart().getInfoPromo('DOP', city.link);
    expect(cartTotal(cart())).toBe(9);
    expect(checkoutAmounts(cart())).toMatchObject({
      fullPrice: 10,
      subtotal: 9,
      discounted: true,
      total: 9,
    });
  });

  it.each([
    ['online', false, 1],
    ['sbp', false, 1],
    ['cash', false, 0],
    ['online', true, 0],
  ] as const)(
    'нулевой итог с бесплатной доставкой, оплата %s, самовывоз %s',
    async (id, pickup, delivery) => {
      cart().plus(11);
      cart().setTypeOrder(pickup);
      cart().setTypePay({ id, name: id });
      request.mockResolvedValueOnce({
        promo_action: 1,
        limits: { free_drive: 1 },
        sale: { cat_sale: 4, type_price: 2, count_sale: 100 },
      });
      await cart().getInfoPromo('ZERO', city.link);
      expect(checkoutAmounts(cart())).toMatchObject({
        fullPrice: 200,
        subtotal: 0,
        delivery,
        total: delivery,
      });
    }
  );

  it('добавляет тариф к сумме после скидки только при платной доставке', () => {
    cart().plus(11);
    cart().setAddrDiv({ id: 8, sum_div: 120 });
    expect(checkoutAmounts(cart())).toMatchObject({
      subtotal: 200,
      delivery: 120,
      total: 320,
    });
    cart().setAddrDiv({ id: 8, sum_div: 120, free_drive: 1 });
    expect(checkoutAmounts(cart())).toMatchObject({
      subtotal: 200,
      delivery: 0,
      total: 200,
    });
  });

  it.each([231, 232, 233, 351])(
    'ограничивает товар %i одной штукой и не пишет повторное добавление',
    (id) => {
      cart().plus(id);
      cart().plus(id);
      expect(cart()).toMatchObject({ itemsCount: 1, allPrice: 10 });
      expect(useProfileStore.getState().saveUserActions).toHaveBeenCalledTimes(
        1
      );
      expect(
        vi
          .mocked(window.localStorage.setItem)
          .mock.calls.filter(([key]) => key === 'setCart')
      ).toHaveLength(1);
    }
  );

  it('проверяет 98/99/100, сбрасывает выбранный слот только после реального изменения', () => {
    useCartStore.setState({
      items: [
        { item_id: 11, cat_id: 4, count: 98, one_price: 200, all_price: 19600 },
      ],
      itemsCount: 98,
      dateTimeOrder: slot,
    });
    cart().plus(11);
    expect(cart()).toMatchObject({
      itemsCount: 99,
      allPrice: 19800,
      dateTimeOrder: null,
    });
    cart().setDataTimeOrder(slot);
    cart().plus(11);
    expect(cart()).toMatchObject({ itemsCount: 99, dateTimeOrder: slot });
    cart().minus(11);
    expect(cart()).toMatchObject({ itemsCount: 98, dateTimeOrder: null });
  });

  it('пересчитывает каждый вид приборов по оставшимся блюдам без мутации корзины и правил', () => {
    cart().plus(17);
    expect(cart().items).toEqual([]);
    for (const id of [11, 11, 17, 17, 237, 237, 237, 237]) cart().plus(id);
    expect(cart().itemsCount).toBe(8);
    const previous = cart().items;
    cart().minus(11);
    expect(previous.map((row) => row.count)).toEqual([2, 2, 4]);
    expect(cart().items.map((row) => row.count)).toEqual([1, 1, 2]);
    expect(cart()).toMatchObject({ allPrice: 200, itemsCount: 4 });
    expect(rules.some((rule) => 'count_in_cart' in rule)).toBe(false);
    cart().minus(11, 'zero');
    expect(cart()).toMatchObject({
      items: [],
      itemsCount: 0,
      allPrice: 0,
      itemsOffDops: [],
    });
    expect(JSON.parse(saved() ?? '{}').items).toEqual([]);
  });

  it('трактует −1 как отсутствие ограничения от блюда только для указанного вида приборов', () => {
    cart().plus(12);
    cart().plus(237);
    expect(cart().check_max_count(237)).toBe(99);
    expect(cart().check_max_count(17)).toBe(0);
    expect(cart().itemsCount).toBe(2);
  });

  it('складывает платные и подарочные порции одного блюда один раз и убирает лишние приборы при снятии кода', async () => {
    cart().plus(11);
    cart().plus(11);
    request.mockResolvedValueOnce({
      status_promo: true,
      promo_action: 2,
      limits: {},
      items_add: [{ item_id: 11, count: 1, price: 1 }],
    });
    await cart().getInfoPromo('GIFT', city.link);
    expect(cart().check_max_count(17)).toBe(3);
    for (let i = 0; i < 4; i++) cart().plus(17);
    expect(cart()).toMatchObject({ itemsCount: 6, allPrice: 401 });
    await cart().getInfoPromo('', city.link);
    expect(cart()).toMatchObject({
      itemsCount: 4,
      allPrice: 400,
      itemsWithPromo: [],
    });
    expect(cart().items[1].count).toBe(2);
  });

  it.each(['восстановление', 'город', 'повтор'])(
    'объединяет дубли и применяет те же лимиты при операции «%s»',
    (source) => {
      if (source === 'повтор')
        cart().repeatOrder({ order: delivery, order_items: duplicates });
      else {
        window.localStorage.setItem(
          'setCart',
          JSON.stringify({ city, items: duplicates, updatedAt: Date.now() })
        );
        if (source === 'город')
          cart().applyCityCatalog({ all_items: catalog, free_items: rules });
        else cart().getCartLocalStorage();
      }
      expect(cart().items.map((item) => [item.item_id, item.count])).toEqual([
        [231, 1],
        [11, 99],
      ]);
      expect(cart()).toMatchObject({ itemsCount: 100, allPrice: 19810 });
      expect(cartTotal(cart())).toBe(19810);
      expect(JSON.parse(saved() ?? '{}').items).toHaveLength(2);
    }
  );
});

describe('Пересчёт сохранённой корзины', () => {
  const gift = {
    status_promo: true,
    promo_action: 2,
    limits: {},
    items_add: [{ item_id: 11, count: 1, price: 1 }],
  };
  const save = (items: unknown, age = 0) => {
    window.localStorage.setItem(
      'setCart',
      JSON.stringify({
        city,
        items,
        updatedAt: Date.now() - age,
        checkoutOwner: checkoutOwnerKey('user'),
        dateTimeOrder: slot,
        orderAddr: { id: 8 },
      })
    );
  };

  it('холодный вход с компактным каталогом сохраняет приборы, цену и введённые данные', () => {
    save([...paid, { item_id: 17, count: 2 }]);
    useCartStore.setState({ allItems: [], freeItems: [] });
    const data: CompactCatalog = {
      version: 'a'.repeat(64),
      items: [
        [11, 'Ролл', null, '310', 1, 4, 'roll', 1, 0, 0, [1, 3]],
        [17, 'Палочки', '', 0, 3, 7, null, null, 0, 0, []],
      ],
      limits: [[11, '17', '1']],
      extras: { rolls: [], pizza: [] },
    };
    syncPageCart({ city: 'samara', cart_catalog: data }, true);
    expect(cart()).toMatchObject({
      itemsCount: 4,
      allPrice: 620,
      dateTimeOrder: slot,
      orderAddr: { id: 8 },
    });
    expect(cart().allItems[0]).toMatchObject({
      price: 310,
      tags: [1, 3],
      is_new: 1,
    });
    const snapshot = cart().allItems;
    syncPageCart(
      { city: 'samara', cart_catalog: structuredClone(data) },
      false
    );
    expect(cart().allItems).toBe(snapshot);
    expect(cartTotal(cart())).toBe(620);
    const changed = structuredClone(data);
    changed.version = 'b'.repeat(64);
    changed.items[0][3] = 270;
    changed.limits[0][2] = 0;
    syncPageCart({ city: 'samara', cart_catalog: changed }, false);
    expect(cart().allItems).not.toBe(snapshot);
    expect(cart()).toMatchObject({ itemsCount: 2, allPrice: 540 });
    expect(JSON.parse(saved() ?? '{}').items[0].one_price).toBe(270);

    // Даже при совпадении версии нельзя использовать цены предыдущего города.
    useCitiesStore.setState({ thisCity: 'togliatti' });
    changed.items[0][3] = 250;
    syncPageCart({ city: 'togliatti', cart_catalog: changed }, true);
    expect(cartTotal(cart())).toBe(500);
    expect(JSON.parse(saved() ?? '{}').city.link).toBe('togliatti');
    expect(request).not.toHaveBeenCalled();
  });

  it('обновляет цену в том же городе только по полному ответу и сохраняет приборы при частичном', () => {
    save([...paid, { item_id: 17, count: 2 }]);
    syncPageCart({ all_items: [catalog[1]] }, false);
    expect(cart()).toMatchObject({ itemsCount: 4, allPrice: 400 });
    const updated = [{ ...catalog[0], price: 310 }, ...catalog.slice(1)];
    syncPageCart(
      { all_items: updated, free_items: rules, need_dop: {} },
      false
    );
    expect(cart()).toMatchObject({ itemsCount: 4, allPrice: 620 });
    expect(cartTotal(cart())).toBe(620);
    expect(JSON.parse(saved() ?? '{}').items[0].one_price).toBe(310);
  });

  it('исключает снятое с продажи блюдо и приборы к нему по полному каталогу', () => {
    save([...paid, { item_id: 17, count: 2 }]);
    syncPageCart(
      { all_items: catalog.slice(1), free_items: rules, need_dop: {} },
      false
    );
    expect(cart()).toMatchObject({
      itemsCount: 0,
      allPrice: 0,
      dateTimeOrder: null,
    });
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('не применяет старые цены другого города при неполном ответе и не удаляет сохранённые позиции', () => {
    save(paid);
    const snapshot = saved();
    syncPageCart({ all_items: [] }, true);
    expect(cart().allItems).toEqual([]);
    expect(saved()).toBe(snapshot);
  });

  it.each([true, false])(
    'ожидает полный каталог при переходе и возврате, запись доступна — %s',
    async (writable) => {
      if (!writable)
        window.localStorage.setItem = () => {
          throw new Error('quota');
        };
      cart().plus(11);
      expect(cartTotal(cart())).toBe(200);
      const original = saved();
      useCartStore.setState({
        promoInfo: { promo_name: 'ПОДАРОК' },
        checkPromo: { st: true, text: '' },
        itemsWithPromo: [
          {
            item_id: 12,
            count: 1,
            disabled: true,
            one_price: 300,
            all_price: 0,
          },
        ],
      });
      useCitiesStore.getState().setThisCity('togliatti');
      syncPageCart({ all_items: [] }, true);
      syncPageCart({}, false);
      expect(cart()).toMatchObject({
        items: [],
        itemsCount: 0,
        allPrice: 0,
        promoInfo: null,
        checkPromo: null,
        itemsWithPromo: [],
        pendingCatalogItems: [{ item_id: 11, count: 1 }],
      });
      expect(cartTotal(cart())).toBe(0);
      const calls = request.mock.calls.length;
      expect(await cart().createOrder('user', 'togliatti')).toBe('nothing');
      expect(request).toHaveBeenCalledTimes(calls);
      expect(alert).toHaveBeenCalledWith(
        true,
        expect.stringContaining('меню'),
        false
      );
      cart().setCartLocalStorage();
      expect(saved()).toBe(original);
      request.mockResolvedValueOnce({ all_items: [] });
      await cart().getNewPriceItems('togliatti');
      expect(cart().pendingCatalogItems).toHaveLength(1);
      request.mockResolvedValueOnce({
        all_items: [{ ...catalog[0], price: 250 }],
        free_items: rules,
        need_dop: {},
      });
      await cart().getNewPriceItems('togliatti');
      expect(cart().pendingCatalogItems).toBeNull();
      expect(cartTotal(cart())).toBe(250);
      useCitiesStore.getState().setThisCity('samara');
      syncPageCart(
        { all_items: catalog, free_items: rules, need_dop: {} },
        true
      );
      expect(cartTotal(cart())).toBe(200);
    }
  );

  it('отбрасывает повреждённые значения в хранилище, сохраняя числовые строки', () => {
    save([
      { item_id: 11, count: true },
      { item_id: [11], count: 2 },
      { item_id: 12, count: 1.1 },
      { item_id: '11', count: '2' },
    ]);
    cart().getCartLocalStorage();
    expect(cart()).toMatchObject({ itemsCount: 2, allPrice: 400 });
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('при повторе считает приборы вместе с подтверждённым подарком', async () => {
    request.mockResolvedValueOnce(gift);
    cart().repeatOrder({
      order: { ...delivery, promo_name: 'GIFT' },
      order_items: [...paid, { item_id: 17, count: 3 }],
    });
    await vi.waitFor(() => expect(cart().checkPromo?.st).toBe(true));
    expect(cart()).toMatchObject({ itemsCount: 6, allPrice: 401 });
    expect(cart().items[1].count).toBe(3);
    expect(alert).not.toHaveBeenCalled();
  });

  it('пересчитывает лимит повторно, когда недоступный прибор был условием подарка', async () => {
    cart().setFreeItems([{ item_id: 11, dop_item_id: 17, max_count: 2 }]);
    save([
      { item_id: 12, count: 1 },
      { item_id: 237, count: 1 },
      { item_id: 17, count: 2 },
    ]);
    cookies.set('promo_name', 'GIFT');
    request.mockResolvedValueOnce({ ...gift, limits: { items: [237] } });
    cart().getCartLocalStorage();
    await vi.waitFor(() => expect(cart().promoRequest).toBeNull());
    expect(cart()).toMatchObject({
      itemsCount: 1,
      allPrice: 300,
      itemsWithPromo: [],
      checkPromo: { st: false },
    });
  });

  it.each([0, 1])(
    'срок оформления 72 часа плюс %i мс, чтение не продлевает срок',
    (extra) => {
      vi.useFakeTimers();
      const age = 72 * 60 * 60 * 1000 + extra;
      save(paid, age);
      cart().getCartLocalStorage();
      expect(cart()).toMatchObject({
        itemsCount: 2,
        allPrice: 400,
        cartUpdatedAt: Date.now() - age,
        dateTimeOrder: extra ? null : slot,
        orderAddr: extra ? null : { id: 8 },
      });
    }
  );

  it.each(['подтверждение', 'отказ', 'нет сети'])(
    'учитывает приборы к подарку после перезагрузки — %s',
    async (mode) => {
      save([...paid, { item_id: 17, count: 3 }]);
      cookies.set('promo_name', 'GIFT');
      if (mode === 'нет сети')
        request.mockRejectedValueOnce(new Error('offline'));
      else
        request.mockResolvedValueOnce(mode === 'отказ' ? { st: false } : gift);
      cart().getCartLocalStorage();
      await vi.waitFor(() => expect(cart().promoRequest).toBeNull());
      const accepted = mode === 'подтверждение';
      expect(cart().items[1].count).toBe(accepted ? 3 : 2);
      expect(cart().allPrice).toBe(accepted ? 401 : 400);
      expect(JSON.parse(saved() ?? '{}').items[1].count).toBe(accepted ? 3 : 2);
      if (accepted) expect(alert).not.toHaveBeenCalled();
      else expect(alert).toHaveBeenCalled();
    }
  );

  it('при удалении кода в другой вкладке не сохраняет подарок и лишние приборы', async () => {
    cart().plus(11);
    request.mockResolvedValueOnce(gift);
    await cart().getInfoPromo('GIFT', city.link);
    cart().plus(17);
    cart().plus(17);
    cookies.delete('promo_name');
    cart().getCartLocalStorage();
    expect(cart()).toMatchObject({
      itemsCount: 2,
      allPrice: 200,
      itemsWithPromo: [],
      promoInfo: null,
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('удаление блюда с действующим промокодом записывает только конечное состояние', async () => {
    cart().plus(11);
    cart().plus(12);
    request.mockResolvedValueOnce(gift);
    await cart().getInfoPromo('GIFT', city.link);
    vi.mocked(window.localStorage.setItem).mockClear();
    cart().minus(12);
    expect(cart()).toMatchObject({ allPrice: 201, itemsCount: 2 });
    expect(
      vi
        .mocked(window.localStorage.setItem)
        .mock.calls.filter(([key]) => key === 'setCart')
    ).toHaveLength(1);
  });

  it('отменяет устаревшее время и сообщает о сокращении количества при восстановлении', () => {
    save(duplicates);
    cart().getCartLocalStorage();
    expect(cart().dateTimeOrder).toBeNull();
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('не прячет изменение времени за выбором соусов', () => {
    cart().plus(11);
    cart().setDataTimeOrder(slot);
    cart().setDopsForm(true);
    cart().plus(231);
    expect(cart()).toMatchObject({ dateTimeOrder: null, openDopsForm: false });
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringContaining('время'),
      false
    );
  });

  it('Storybook применяет ограничения к блюдам, приборам, отдельным дополнениям и подарку', () => {
    const menu = ['1', '33', '17', '237', '231'].map((id) => ({
      id,
      price: id === '1' ? '500' : '0',
      cat_id: ['1', '33'].includes(id) ? '4' : '7',
    }));
    const counts = { 1: 1, 17: 50, 237: 50, 231: 2 };
    expect(normalizeCounts(menu, counts).counts).toEqual({
      1: 1,
      17: 2,
      237: 2,
      231: 1,
    });
    expect(normalizeCounts(menu, counts, 'ПОДАРОК').counts).toEqual({
      1: 1,
      17: 4,
      237: 4,
      231: 1,
    });
    expect(normalizeCounts(menu, { 1: 100, 33: -1 }).counts).toEqual({ 1: 99 });
  });
});

describe('Повтор заказа', () => {
  it.each([
    { order_items: [] },
    { order_items: [{ item_id: 11, count: 0 }] },
    { order_items: [{ item_id: 11, count: 1.5 }] },
    { order_items: [...paid, { item_id: 999, count: 2 }] },
  ])(
    'сохраняет текущую корзину при ошибке проверки заказа $order_items',
    ({ order_items }) => {
      cart().plus(11);
      cart().plus(11);
      cart().setDataTimeOrder(slot);
      const before = saved();
      cart().repeatOrder({ order: delivery, order_items });
      expect(cart()).toMatchObject({
        itemsCount: 2,
        allPrice: 400,
        dateTimeOrder: slot,
        items: paid,
      });
      expect(saved()).toBe(before);
      expect(setBasket).not.toHaveBeenCalled();
      expect(alert).toHaveBeenCalled();
    }
  );

  it.each([320, 667, 668, 800, 801, 990, 991, 1440])(
    'открывает корзину по варианту интерфейса при ширине %i',
    (width) => {
      const { isMobile } = getViewportFlags(width);
      cart().repeatOrder({ order: delivery, order_items: paid }, isMobile);
      if (width <= 667) expect(push).toHaveBeenCalledWith('/samara/cart');
      else expect(setBasket).toHaveBeenCalledWith(true);
      expect(push).toHaveBeenCalledTimes(width <= 667 ? 1 : 0);
    }
  );

  it('не наследует адрес, дату, сдачу, оплату и комментарий от другой доставки', () => {
    useCartStore.setState({
      orderAddr: { id: 1, point_id: 1 },
      dateTimeOrder: slot,
      typePay: { id: 'online', name: 'Картой' },
      comment: 'Старый адрес',
      sdacha: 500,
      summDiv: 90,
    });
    cart().repeatOrder({ order: delivery, order_items: paid });
    expect(cart()).toMatchObject({
      typeOrder: 'dev',
      orderAddr: null,
      point_id: null,
      summDiv: 0,
      dateTimeOrder: null,
      typePay: null,
      sdacha: '',
      comment: '',
      allPrice: 400,
    });
    expect(setBasket).toHaveBeenCalledWith(true);
  });

  it('переключает доставку и самовывоз в обе стороны с новыми данными', () => {
    useCartStore.setState({ orderAddr: { id: 3 }, dateTimeOrder: slot });
    cart().repeatOrder({
      order: { type_order_: 2, pic_info: { id: 7 } },
      order_items: paid,
    });
    expect(cart()).toMatchObject({
      orderAddr: null,
      orderPic: { id: 7 },
      point_id: 7,
      typePay: { id: 'cash' },
      dateTimeOrder: null,
    });
    cart().repeatOrder({
      order: { ...delivery, street_info: { id: 2, point_id: 2, sum_div: 120 } },
      order_items: paid,
    });
    expect(cart()).toMatchObject({
      orderAddr: { id: 2 },
      orderPic: null,
      point_id: 2,
      summDiv: 120,
      typePay: null,
    });
  });

  it('при восстановлении сбрасывает оплату, недоступную для этого способа получения', () => {
    window.localStorage.setItem(
      'setCart',
      JSON.stringify({
        city,
        items: paid,
        updatedAt: Date.now(),
        typeOrder: 'pic',
        typePay: { id: 'sbp', name: 'СБП' },
        checkoutOwner: checkoutOwnerKey('user'),
      })
    );
    cart().getCartLocalStorage();
    expect(cart().typePay).toBeNull();
  });
});
