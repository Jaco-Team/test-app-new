import matrix from '../contracts/cart-quote-cases.json';
import { cartLine } from '../shared/cartFixtures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { isCartPaymentAvailable } from '@/site/shared/lib/cartPaymentOptions';
import {
  cardCheckoutFingerprint,
  clearCardCheckoutRequest,
  saveCardCheckoutRequest,
} from '@/site/shared/lib/cardCheckout';

const request = vi.hoisted(() =>
  vi.fn<(module: string, data: { type: string }) => Promise<unknown>>()
);
vi.mock('@/site/shared/api/client', () => ({
  api: request,
  apiAddress: vi.fn(),
  endPaymentFlow: vi.fn(),
  beginPaymentFlow: vi.fn(),
  getPaymentFlowId: vi.fn(),
  trackPaymentClientEvent: vi.fn(),
}));
vi.mock('@/site/shared/analytics/checkoutSteps', () => ({
  trackCheckoutStep: vi.fn(),
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  setUserIdAll: vi.fn(),
}));
vi.mock('@/site/shared/analytics/createMetrikaTracker', () => ({
  default: () => vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({
  captureMessage: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
}));
vi.mock('js-cookie', () => ({
  default: { get: vi.fn(), remove: vi.fn(), set: vi.fn() },
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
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
const token = 'checkout-user';
const alert = vi.fn();
const address = {
  id: 8,
  street: 'Первая',
  home: '10',
  comment: 'Не звонить',
  sum_div: 120,
  point_id: 7,
  xy: [53.5, 49.3],
};
const slot = { id: '12:30', date: '2027-01-02', name: '12:30 - 13:00' };
const cash = { id: 'cash', name: 'Наличными курьеру' };
const sbp = { id: 'sbp', name: 'СБП на сайте' };
const online = { id: 'online', name: 'Картой на сайте' };
const orders = () =>
  request.mock.calls.filter(([, data]) => data.type === 'create_order_pre');

function setPrice(price: number) {
  const items = [cartLine(2, 1, price)];
  useCartStore.setState({
    items,
    itemsOffDops: items,
    allPrice: price,
    allPriceWithoutPromo: price,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-31T20:01:00Z')); // 1 января в Самаре
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
  });
  vi.stubGlobal('document', { cookie: '' });
  vi.stubEnv('NEXT_PUBLIC_SBP_ENABLED', 'true');
  request
    .mockReset()
    .mockResolvedValue({ st: false, text: 'Тест без платежа' });
  alert.mockClear();
  useCartStore.setState(useCartStore.getInitialState(), true);
  useHeaderStoreNew.setState({ token, setActiveModalAlert: alert });
  useCitiesStore.setState({
    thisCity: 'samara',
    thisCityList: [{ id: 2, link: 'samara' }],
  });
  useProfileStore.setState({ userInfo: { id: 9, mail: 'user@example.test' } });
  setPrice(450);
  useCartStore.setState({
    orderAddr: address,
    comment: address.comment,
    typePay: cash,
    summDiv: 120,
    point_id: 7,
    timePreOrder: [slot],
    dateTimeOrder: slot,
  });
  cart().setCartLocalStorage();
});

afterEach(() => {
  clearCardCheckoutRequest(token);
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('новая и оформленная корзины на одном устройстве', () => {
  const saved = () => window.localStorage.getItem('setCart');
  const snapshot = () => cart().captureCheckoutCart(token, 'samara');
  const register = () => {
    cart().registerPaidOrder(
      {
        ...snapshot(),
        orderId: 10,
        pointId: 7,
        method: 'online',
        trackPurchase: false,
      },
      token
    );
    request.mockResolvedValueOnce({ st: true, status: 'confirmed' });
  };

  it.each([
    ['новый состав', { items: [{ item_id: 999, count: 5 }] }],
    ['новая версия того же состава', { cartRevision: 'другая вкладка' }],
    ['другое время записи', { updatedAt: 12345 }],
    ['новый владелец', { checkoutOwner: 'другой покупатель' }],
    ['новый город', { city: { link: 'togliatti' } }],
  ])(
    'поздняя оплата при изменениях в другой вкладке — %s',
    async (_, patch) => {
      register();
      const confirming = cart().startPaidConfirmation();
      const newer = JSON.stringify({
        ...JSON.parse(saved() ?? '{}'),
        ...patch,
      });
      window.localStorage.setItem('setCart', newer);
      await confirming;
      expect(cart().paidConfirmationState).toBe('confirmed');
      expect(saved()).toBe(newer);
    }
  );

  it('очищает неизменившиеся товары после возврата из банка и загрузки каталога', async () => {
    const original = snapshot();
    register();
    useCartStore.setState(useCartStore.getInitialState(), true);
    cart().setAllItems([{ id: 2, price: 450 }]);
    cart().getCartLocalStorage();
    expect(snapshot()).toEqual(original);
    expect(cart().restorePaidOrder('samara')).toMatchObject(original);
    await cart().startPaidConfirmation();
    expect(cart().paidConfirmationState).toBe('confirmed');
    expect(cart().items).toEqual([]);
    expect(JSON.parse(saved() ?? '{}').items).toEqual([]);
  });

  it('подтверждает оплату при неполном каталоге до восстановления корзины', async () => {
    register();
    useCartStore.setState(useCartStore.getInitialState(), true);
    cart().suspendCartCatalog();
    cart().restorePaidOrder('samara');
    await cart().startPaidConfirmation();
    expect(cart().paidConfirmationState).toBe('confirmed');
    expect(JSON.parse(saved() ?? '{}').items).toEqual([]);
    expect(cart().pendingCatalogItems).toEqual([]);
    cart().setAllItems([{ id: 2, price: 450 }]);
    cart().getCartLocalStorage();
    expect(cart().items).toEqual([]);
  });

  it('одинаковые товары, собранные заново в ту же миллисекунду, имеют другую версию', async () => {
    const original = snapshot();
    register();
    cart().setCartLocalStorage();
    const newer = saved();
    expect(snapshot().cartVersion).not.toBe(original.cartVersion);
    expect(snapshot().cartKey).toBe(original.cartKey);
    await cart().startPaidConfirmation();
    expect(cart().items).toHaveLength(1);
    expect(saved()).toBe(newer);
  });

  it('за наличные запоминает корзину до запроса и не очищает поздние изменения', async () => {
    const original = snapshot();
    request.mockResolvedValueOnce({
      st: true,
      order_id: 10,
      check: { order: { order_id: 10, point_id: 7 } },
    });
    const creating = cart().createOrder(token, 'samara');
    useCartStore.setState({ items: [cartLine(3, 2)] });
    cart().setCartLocalStorage();
    const newer = saved();
    await creating;
    expect(cart().checkoutCart).toEqual(original);
    cart().clearCartData(cart().checkoutCart);
    expect(saved()).toBe(newer);
    expect(cart().items[0].item_id).toBe(3);
  });

  it('после потери ответа использует версию первой попытки, даже если набор товаров тот же', async () => {
    const original = snapshot();
    request
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ st: false, order_attempt_status: 'pending' })
      .mockResolvedValueOnce({
        st: true,
        order_id: 10,
        order_attempt_status: 'complete',
        check: { order: { order_id: 10, point_id: 7 } },
      });
    expect(await cart().createOrder(token, 'samara')).toBe('wait_payment');
    cart().setCartLocalStorage();
    const newer = saved();
    expect(snapshot().cartVersion).not.toBe(original.cartVersion);
    await cart().orderAttemptRetry?.();
    expect(orders()).toHaveLength(1);
    expect(cart().checkoutCart).toEqual(original);
    cart().clearCartData(cart().checkoutCart);
    expect(saved()).toBe(newer);
  });

  it('повторно проверяет сохранённый заказ перед записью пустой корзины', () => {
    const original = snapshot();
    const newer = JSON.stringify({
      ...JSON.parse(saved() ?? '{}'),
      cartRevision: 'новая',
    });
    const unsubscribe = useCartStore.subscribe((state) => {
      if (!state.items.length) window.localStorage.setItem('setCart', newer);
    });
    try {
      cart().clearCartData(original);
      expect(saved()).toBe(newer);
    } finally {
      unsubscribe();
    }
  });
});

describe('недоступное хранилище и срок оформления', () => {
  const blocked = () => {
    throw new Error('storage blocked');
  };

  it.each(['отказ чтения', 'квота', 'нет ключа', 'повреждённый JSON'])(
    'не теряет свежие реквизиты при оплате наличными — %s',
    async (failure) => {
      if (failure === 'отказ чтения') window.localStorage.getItem = blocked;
      if (failure === 'квота') {
        window.localStorage.removeItem('setCart');
        window.localStorage.setItem = blocked;
        cart().setCartLocalStorage();
        expect(cart().cartStorageFailed).toBe(true);
      }
      if (failure === 'нет ключа') window.localStorage.removeItem('setCart');
      if (failure === 'повреждённый JSON')
        window.localStorage.setItem('setCart', '{');
      await cart().createOrder(token, 'samara');
      expect(orders()).toHaveLength(1);
      expect(cart()).toMatchObject({
        orderAddr: address,
        typePay: cash,
        dateTimeOrder: slot,
        comment: address.comment,
      });
    }
  );

  it('после отказа записи не возвращает устаревшие реквизиты с диска', () => {
    window.localStorage.setItem = blocked;
    cart().changeComment('Введите код домофона');
    cart().setAllItems([{ id: 2, price: 450 }]);
    cart().getCartLocalStorage();
    cart().restoreOwnedCheckout();
    expect(cart().comment).toBe('Введите код домофона');
  });

  it('после 72 часов не отправляет заказ на старый адрес и объясняет причину', async () => {
    vi.setSystemTime(Date.now() + 72 * 60 * 60 * 1000 + 1);
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(cart()).toMatchObject({
      orderAddr: null,
      typePay: null,
      DBClick: false,
    });
    expect(cart().items).toHaveLength(1);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringContaining('истёк'),
      false
    );
  });

  it('без времени и без сохранённой копии просит перепроверить оплату и сохраняет адрес', async () => {
    window.localStorage.removeItem('setCart');
    useCartStore.setState({ cartUpdatedAt: 0 });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(cart()).toMatchObject({ orderAddr: address, typePay: cash });
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringContaining('Выберите способ оплаты ещё раз'),
      false
    );
    cart().setTypePay(cash);
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(1);
  });

  it.each(['getItem', 'setItem'] as const)(
    'до создания СБП проверяет возможность возврата, недоступен %s',
    async (operation) => {
      window.sessionStorage[operation] = blocked;
      useCartStore.setState({ typePay: sbp, dateTimeOrder: null });
      await cart().createOrder(token, 'samara');
      expect(orders()).toHaveLength(0);
      expect(cart()).toMatchObject({
        orderAddr: address,
        typePay: sbp,
        DBClick: false,
      });
      expect(alert).toHaveBeenCalledWith(
        true,
        expect.stringContaining('из банка'),
        false
      );
    }
  );
});

describe('адрес, кафе и выбранное время', () => {
  it('сохраняет только итоговые параметры типа, даты и адреса с учётом промокода', async () => {
    const save = vi.fn(cart().setCartLocalStorage);
    useCartStore.setState({
      setCartLocalStorage: save,
      promoInfo: {
        limits: { type_order: 3, free_drive: 1, date: { min: slot.date } },
      },
    });
    cart().setDataTimeOrder(slot);
    expect(save).toHaveBeenCalledTimes(1);
    expect(cart()).toMatchObject({ free_drive: 1, checkPromo: { st: true } });
    const updatedAt = cart().cartUpdatedAt;
    vi.advanceTimersByTime(1000);
    request.mockResolvedValueOnce([{ ...address, point_id: 9 }]);
    await cart().getMySavedAddr('samara');
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ touch: false });
    expect(cart()).toMatchObject({
      cartUpdatedAt: updatedAt,
      dateTimeOrder: null,
      free_drive: 0,
      checkPromo: { st: false },
    });
    cart().setTypeOrder(true);
    expect(save).toHaveBeenCalledTimes(3);
    expect(
      JSON.parse(window.localStorage.getItem('setCart') ?? '{}')
    ).toMatchObject({
      typeOrder: 'pic',
      typePay: { id: 'cash', name: 'В кафе' },
      summDiv: 0,
      updatedAt: updatedAt + 1000,
    });
    cart().setPoint({ id: 8 });
    expect(save).toHaveBeenCalledTimes(4);
    cart().setTypeOrder(false);
    expect(save).toHaveBeenCalledTimes(5);
    expect(cart()).toMatchObject({
      typeOrder: 'dev',
      typePay: null,
      summDiv: 120,
    });
  });

  it('при смене адреса очищает прежнюю подсказку и время, сохраняет выбор в корзине', () => {
    cart().setAddrDiv({ ...address, id: 10, comment: '', sum_div: 75 });
    expect(cart()).toMatchObject({
      comment: '',
      summDiv: 75,
      dateTimeOrder: null,
      timePreOrder: null,
      point_id: null,
    });
    expect(
      JSON.parse(window.localStorage.getItem('setCart') ?? '{}')
    ).toMatchObject({ comment: '', dateTimeOrder: null });
    cart().setAddrDiv(address);
    expect(cart().comment).toBe(address.comment);
  });

  it('не заменяет ручной комментарий подсказкой нового адреса', () => {
    cart().changeComment('Встречу у входа');
    cart().setAddrDiv({
      ...address,
      id: 10,
      point_id: 8,
      comment: 'Оставить у двери',
    });
    expect(cart()).toMatchObject({
      comment: 'Встречу у входа',
      dateTimeOrder: null,
    });
  });

  it('обновление того же адреса сохраняет время и ручную очистку поля', async () => {
    cart().changeComment('');
    request.mockResolvedValueOnce([{ ...address, id: '8', point_id: '7' }]);
    await cart().getMySavedAddr('samara');
    expect(cart()).toMatchObject({ dateTimeOrder: slot, comment: '' });
  });

  it('при новом назначении кафе у прежнего адреса сбрасывает время из ответа серверной адресной книги', async () => {
    request.mockResolvedValueOnce([
      { ...address, point_id: 9, comment: 'Другой подъезд' },
    ]);
    await cart().getMySavedAddr('samara');
    expect(cart()).toMatchObject({
      dateTimeOrder: null,
      comment: 'Другой подъезд',
    });
  });

  it('не сбрасывает дату при повторном выборе того же кафе, сбрасывает при смене кафе и типа заказа', () => {
    cart().setTypeOrder(true);
    expect(cart().dateTimeOrder).toBeNull();
    cart().setPoint({ id: 7 });
    cart().setDataTimeOrder(slot);
    cart().setPoint({ id: '7' });
    expect(cart().dateTimeOrder).toEqual(slot);
    cart().setPoint({ id: 9 });
    expect(cart().dateTimeOrder).toBeNull();
    cart().setDataTimeOrder(slot);
    cart().setTypeOrder(false);
    expect(cart().dateTimeOrder).toBeNull();
  });

  it('не возвращает старые слоты при позднем ответе для прежней точки', async () => {
    request.mockResolvedValueOnce([slot]);
    const loading = cart().getTimesPred(7, slot.date);
    cart().setAddrDiv({ ...address, point_id: 9 });
    await loading;
    expect(cart()).toMatchObject({
      point_id: null,
      dateTimeOrder: null,
      timePreOrder: null,
    });
  });

  it('игнорирует расписание, рассчитанное для другого состава корзины', async () => {
    request.mockResolvedValueOnce([slot]);
    const loading = cart().getTimesPred(7, slot.date);
    cart().minus(2);
    await loading;
    expect(cart()).toMatchObject({ dateTimeOrder: null, timePreOrder: null });
  });

  it.each(['getTimesPred', 'getDataPred'] as const)(
    'отличает сбой %s от пустой выдачи',
    async (method) => {
      request
        .mockResolvedValueOnce({ st: false, transport_error: true })
        .mockResolvedValue([]);
      expect(await cart()[method]()).toBe('error');
      expect(await cart()[method]()).not.toBe('error');
    }
  );
});

describe('ограничения при создании нового заказа', () => {
  it('очищает сдачу при смене способа оплаты или получении в кафе', () => {
    cart().setSdacha('1000');
    cart().setTypePay(cash);
    expect(cart().sdacha).toBe('1000');
    cart().setTypePay(online);
    expect(cart().sdacha).toBe('');
    cart().setTypePay(cash);
    cart().setSdacha('2000');
    cart().setTypeOrder(true);
    expect(cart().sdacha).toBe('');
    cart().setTypeOrder(false);
    expect(cart()).toMatchObject({ typePay: null, sdacha: '' });
    expect(
      JSON.parse(window.localStorage.getItem('setCart') ?? '{}').sdacha
    ).toBe('');
  });

  it('очищает время и подсказку вместе с некорректным адресом', async () => {
    useCartStore.setState({ orderAddr: { ...address, xy: [91, 49.3] } });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(cart()).toMatchObject({
      orderAddr: null,
      comment: '',
      dateTimeOrder: null,
      summDiv: 0,
    });
    expect(
      JSON.parse(window.localStorage.getItem('setCart') ?? '{}')
    ).toMatchObject({ orderAddr: null, comment: '', dateTimeOrder: null });
  });

  it('для самовывоза требует выбрать кафе даже при переходе в обход формы', async () => {
    cart().setTypeOrder(true);
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringMatching(/кафе/i),
      false
    );
  });

  it('проверяет прошедший слот текущего дня повторно перед созданием заказа', async () => {
    vi.setSystemTime(new Date('2027-01-02T08:31:00Z')); // 12:31 в Самаре
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringMatching(/время заказа уже прошло/i),
      false
    );
    expect(cart()).toMatchObject({
      dateTimeOrder: slot,
      comment: address.comment,
    });
    cart().setDataTimeOrder({ id: -1, name: 'В ближайшее время' });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(1);
  });

  it('просит выбрать время заново после смены даты по местному времени', async () => {
    useCartStore.setState({ dateTimeOrder: { ...slot, date: '2026-12-31' } });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringMatching(/дата заказа уже прошла/i),
      false
    );
  });

  it.each([
    ['dev', 'cash', 9, true],
    ['dev', 'pay_page', 9, false],
    ['dev', 'other', 9, false],
    ['pic', 'cash', 9, true],
    ['pic', 'online', 9, false],
    ['pic', 'sbp', 9, false],
    ['pic', 'online', 103162, true],
    ['pic', 'sbp', 17622, true],
  ] as const)(
    'доступность %s / %s / %s',
    (typeOrder, paymentId, userId, available) => {
      expect(isCartPaymentAvailable({ typeOrder, paymentId, userId })).toBe(
        available
      );
    }
  );

  it.each([
    sbp,
    { id: 'pay_page', name: 'Старая оплата' },
    { id: 'other', name: 'Неизвестный' },
  ])('не оформляет заказ с недоступным способом $id', async (typePay) => {
    vi.stubEnv('NEXT_PUBLIC_SBP_ENABLED', 'false');
    useCartStore.setState({ typePay, dateTimeOrder: null });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringMatching(/способ оплаты/i),
      false
    );
    expect(cart().DBClick).toBe(false);
  });

  it.each([
    [6879, 1],
    [6880, 0],
    [7001, 0],
  ])(
    'наличные за доставку, товары %i ₽ и тариф зоны 120 ₽',
    async (price, expected) => {
      setPrice(price);
      await cart().createOrder(token, 'samara');
      expect(orders()).toHaveLength(expected);
      if (!expected)
        expect(alert).toHaveBeenCalledWith(
          true,
          expect.stringMatching(/7\s?000/),
          false
        );
    }
  );

  it('сравнивает с лимитом сумму после скидки', async () => {
    setPrice(7000);
    useCartStore.setState({
      allPrice: 6000,
      checkPromo: { st: true, text: 'Скидка' },
      promoInfo: { promo_name: 'ЛЕТО' },
    });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(1);
  });

  it('до применения бесплатной доставки учитывает тариф зоны как на сервере', async () => {
    setPrice(6880);
    useCartStore.setState({
      free_drive: 1,
      orderAddr: { ...address, free_drive: 1 },
      summDiv: 0,
    });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(0);
    expect(alert).toHaveBeenCalledWith(
      true,
      expect.stringMatching(/7\s?000/),
      false
    );
  });

  it('при самовывозе не учитывает тариф сохранённого адреса', async () => {
    cart().setTypeOrder(true);
    cart().setPoint({ id: 7 });
    setPrice(6999);
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(1);
  });

  it.each(['samara', 'togliatti'])(
    'самовывоз от 7000 ₽ направляет в поддержку, %s',
    async (city) => {
      useCitiesStore.setState({ thisCity: city });
      cart().setTypeOrder(true);
      cart().setPoint({ id: 7 });
      setPrice(7000);
      await cart().createOrder(token, city);
      expect(orders()).toHaveLength(0);
      expect(alert).toHaveBeenCalledWith(
        true,
        expect.stringMatching(/поддержк/i),
        false
      );
    }
  );

  it.each([sbp, online])(
    'не начинает оплату $id за доставку на завтра',
    async (typePay) => {
      useCartStore.setState({ typePay });
      await cart().createOrder(token, 'samara');
      expect(orders()).toHaveLength(0);
      expect(alert).toHaveBeenCalledWith(
        true,
        expect.stringMatching(/сегодня|день в день/i),
        false
      );
    }
  );

  it.each([
    ['2027-01-01', 9],
    ['2027-01-02', 103162],
  ])(
    'допускает дату по Самаре или служебное исключение %s, %i',
    async (date, id) => {
      useProfileStore.setState({ userInfo: { id } });
      useCartStore.setState({ typePay: sbp, dateTimeOrder: { ...slot, date } });
      await cart().createOrder(token, 'samara');
      expect(orders()).toHaveLength(1);
    }
  );

  it('не блокирует повторную проверку уже созданного платежа после смены даты', async () => {
    useCartStore.setState({ typePay: online, cardCheckoutAttemptActive: true });
    saveCardCheckoutRequest(token, {
      fingerprint: cardCheckoutFingerprint(cart(), token, 'samara'),
      reference: { pointId: 7, orderId: 891 },
      city: 'samara',
      confirmation: 'embedded',
    });
    expect(await cart().createOrder(token, 'samara')).toBe('wait_payment');
    expect(orders()).toHaveLength(0);
    expect(cart().pendingPaidOrder).toMatchObject({ orderId: 891 });
  });
});

describe('серверная сверка корзины', () => {
  const policy = { pickup_online: false, preorder_online: false, sbp: true };
  const quote = {
    cart_hash: 'a'.repeat(64),
    point_id: 7,
    my_cart: [
      { id: 2, count: 1, name: 'Ролл', full_price: 450, new_full_price: 450 },
    ],
    my_cart_promo: [],
    all_price: 450,
    new_all_price: 450,
    discount: 0,
    sum_div: 120,
    total: 570,
    payment_methods: ['cash'],
  };
  beforeEach(() => {
    useProfileStore.setState({
      userInfo: { id: 9, mail: 'user@example.test', checkout_policy: policy },
    });
  });

  it('передаёт подтверждённую версию в единственный запрос создания', async () => {
    request.mockResolvedValueOnce({ st: true, quote });
    await cart().createOrder(token, 'samara');
    expect(request.mock.calls[0][1]).toMatchObject({
      type: 'check_my_cart',
      typeOrder: 0,
      point_id: 7,
      city_id: 'samara',
      dateTimeOrder: JSON.stringify(slot),
      typePay: 'cash',
    });
    expect(orders()).toHaveLength(1);
    expect(orders()[0][1]).toMatchObject({ cart_hash: quote.cart_hash });
  });

  it.each([true, false])(
    'изменение стоимости требует подтверждения, выбор %s',
    async (accepted) => {
      request.mockResolvedValueOnce({
        st: true,
        quote: { ...quote, sum_div: 190, total: 640 },
      });
      const creation = cart().createOrder(token, 'samara');
      await vi.advanceTimersByTimeAsync(0);
      expect(orders()).toHaveLength(0);
      expect(cart().quoteReview?.changes).toContain('Доставка — 120 ₽ → 190 ₽');
      cart().quoteReview?.finish(accepted);
      await creation;
      expect(orders()).toHaveLength(accepted ? 1 : 0);
      expect(cart().quoteReview).toBeNull();
    }
  );

  it.each([true, false])(
    'вторую скидку применяет только после согласия с суммой, выбор %s',
    async (accepted) => {
      const current = matrix.results.byItem;
      const verified = matrix.results.twoGroups;
      const items = current.my_cart.map((row) => ({
        ...cartLine(row.id, row.count, row.full_price / row.count),
        all_price: row.new_full_price,
      }));
      useCartStore.setState({
        items,
        itemsOffDops: items,
        allPrice: current.total,
        allPriceWithoutPromo: 1000,
        free_drive: 1,
        checkPromo: { st: true, text: '' },
        promoInfo: { promo_name: 'SALE', status_promo: true },
      });
      request.mockResolvedValueOnce({
        st: true,
        quote: { ...quote, ...verified, all_price: 1000, sum_div: 0 },
      });
      const creation = cart().createOrder(token, 'samara');
      await vi.advanceTimersByTimeAsync(0);
      expect(orders()).toHaveLength(0);
      expect(cart().quoteReview).toMatchObject({
        changes: [
          'Пицца — 1 шт. за 400 ₽ → 1 шт. за 320 ₽',
          'Итого — 950 ₽ → 870 ₽',
        ],
        total: 870,
      });
      cart().quoteReview?.finish(accepted);
      await creation;
      expect(orders()).toHaveLength(accepted ? 1 : 0);
      if (accepted)
        expect(orders()[0][1]).toMatchObject({ cart_hash: quote.cart_hash });
    }
  );

  it('сверяет подарок даже при том же итоге и не применяет согласие к другой корзине', async () => {
    request.mockResolvedValueOnce({
      st: true,
      quote: {
        ...quote,
        my_cart_promo: [
          { id: 2, count: 1, name: 'Ролл', full_price: 450, new_full_price: 0 },
        ],
        all_price: 900,
        discount: 450,
      },
    });
    const creation = cart().createOrder(token, 'samara');
    await vi.advanceTimersByTimeAsync(0);
    expect(cart().quoteReview?.changes[0]).toMatch(/Подарок/);
    setPrice(990);
    cart().quoteReview?.finish(true);
    await creation;
    expect(orders()).toHaveLength(0);
    expect(cart().DBClick).toBe(false);
  });

  it.each([
    { st: false, text: 'Товар больше недоступен' },
    { st: true, quote: { ...quote, payment_methods: [] } },
    { st: true, quote: { ...quote, total: 0 } },
    { st: true, quote: { ...quote, cart_hash: '' } },
    { st: true, quote: { ...quote, point_id: 99 } },
    { st: false, transport_error: true },
  ])(
    'не отправляет заказ без действительного расчёта или оплаты %j',
    async (result) => {
      request.mockResolvedValueOnce(result);
      await cart().createOrder(token, 'samara');
      expect(orders()).toHaveLength(0);
      expect(alert).toHaveBeenCalledOnce();
      expect(cart().DBClick).toBe(false);
    }
  );

  it('игнорирует расчёт для предыдущего города', async () => {
    request.mockResolvedValueOnce({ st: true, quote });
    const creation = cart().createOrder(token, 'samara');
    useCitiesStore.setState({ thisCity: 'togliatti' });
    await creation;
    expect(orders()).toHaveLength(0);
    expect(cart().quoteReview).toBeNull();
  });

  it('права на самовывоз и предзаказ берёт из профиля API', () => {
    const allowed = (typeOrder: string, rules: typeof policy, userId: number) =>
      isCartPaymentAvailable({
        typeOrder,
        paymentId: 'online',
        policy: rules,
        userId,
        schedule: slot,
      });
    expect(allowed('pic', policy, 103162)).toBe(false);
    expect(allowed('pic', { ...policy, pickup_online: true }, 9)).toBe(true);
    expect(allowed('dev', policy, 17622)).toBe(false);
    expect(allowed('dev', { ...policy, preorder_online: true }, 9)).toBe(true);
    expect(
      isCartPaymentAvailable({
        typeOrder: 'dev',
        paymentId: 'sbp',
        policy: { ...policy, sbp: false },
      })
    ).toBe(false);
  });

  it('после отказа нового API без загруженного профиля получает расчёт до следующей отправки', async () => {
    useProfileStore.setState({ userInfo: {} });
    request.mockResolvedValueOnce({
      st: false,
      text: 'Подтвердите новый расчёт.',
      checkout_attempt: 'not_started',
      quote,
    });
    await cart().createOrder(token, 'samara');
    expect(orders()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(310);
    request.mockResolvedValueOnce({ st: true, quote });
    await cart().createOrder(token, 'samara');
    expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
      'create_order_pre',
      'check_my_cart',
      'create_order_pre',
    ]);
    expect(orders()[1][1]).toMatchObject({ cart_hash: quote.cart_hash });
  });
});
