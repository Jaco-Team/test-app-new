import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';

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

const header = useHeaderStoreNew.getState;
const cart = useCartStore.getState;
const city = { link: 'samara', name: 'Самара' };
const address = {
  id: 8,
  street: 'Первая',
  home: '10',
  comment: 'Позвонить',
  sum_div: 120,
};
const token = 'session-A';
const success = { st: true, user: { id: 1, name: 'Анна' } };
const goods = [
  { item_id: 11, count: 2, one_price: 250, all_price: 500, cat_id: 4 },
];
const stored = () =>
  JSON.parse(window.localStorage.getItem('setCart') ?? '{}') as Record<
    string,
    unknown
  >;

function populate() {
  useCartStore.setState({
    orderAddr: address,
    addrList: [address],
    comment: address.comment,
    summDiv: 120,
    free_drive: 1,
    point_id: 4,
    typePay: { id: 'cash', name: 'Наличные' },
    sdacha: '2000',
    openMailForm: true,
    openConfirmForm: true,
    continueCheckoutAfterEmail: true,
  });
  cart().setCartLocalStorage();
}

function expectClean() {
  expect(cart()).toMatchObject({
    orderAddr: null,
    addrList: [],
    comment: '',
    summDiv: 0,
    free_drive: 0,
    point_id: null,
    typePay: null,
    sdacha: '',
    typeOrder: 'dev',
    dateTimeOrder: null,
    openMailForm: false,
    openConfirmForm: false,
    continueCheckoutAfterEmail: false,
  });
  expect(cart().items).toMatchObject([{ item_id: 11, count: 2 }]);
}

function reload() {
  useHeaderStoreNew.setState(useHeaderStoreNew.getInitialState(), true);
  useCartStore.setState(useCartStore.getInitialState(), true);
  useCartStore.setState({
    allItems: [{ id: 11, type: 1, cat_id: 4, name: 'Ролл', price: 250 }],
  });
}

beforeEach(() => {
  request.mockReset();
  cookies.clear();
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
    dataLayer: [],
  });
  vi.stubGlobal('document', { visibilityState: 'visible' });
  reload();
  useProfileStore.setState(useProfileStore.getInitialState(), true);
  useProfileStore.setState({ saveUserActions: vi.fn() });
  useCitiesStore.setState({ thisCity: 'samara', thisCityList: [city] });
  useCartStore.setState({ items: goods });
  header().acceptAuth({ token, name: 'Анна' }, 'start');
});

afterEach(() => vi.unstubAllGlobals());

describe('Потерянный ответ входа', () => {
  it.each(['checkCode', 'yandexAuthCheck', 'logIn'] as const)(
    '%s проверяет сохранённый токен без повторной отправки команды',
    async (method) => {
      reload();
      request
        .mockResolvedValueOnce({ st: false, transport_error: true })
        .mockResolvedValueOnce(success);
      await header()[method]('test');
      expect(request).toHaveBeenCalledTimes(2);
      expect(request).toHaveBeenLastCalledWith('auth', {
        type: 'check_token',
        token,
      });
      expect(header()).toMatchObject({
        isAuth: 'auth',
        token,
        openModalAlert: false,
      });
    }
  );

  it('без токена предлагает новый код и не повторяет обмен', async () => {
    reload();
    cookies.clear();
    window.localStorage.removeItem('token');
    request.mockResolvedValueOnce({ st: false, transport_error: true });
    expect(await header().checkCode('test')).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
    expect(header().textAlert).toContain('новый код');
  });
});

describe('Общая корзина на одном устройстве', () => {
  it('после выхода А и входа Б остаются только товары, в том числе после перезагрузки', async () => {
    populate();
    expect(stored()).toHaveProperty('checkoutOwner');
    expect(JSON.stringify(stored())).not.toContain(token);
    header().signOut('samara');
    expectClean();
    expect(Object.keys(stored()).sort()).toEqual([
      'city',
      'items',
      'updatedAt',
    ]);
    header().acceptAuth({ token: 'session-B', name: 'Борис' }, 'start');
    request.mockResolvedValueOnce([]);
    await cart().getMySavedAddr('samara');
    cart().getCartLocalStorage();
    expectClean();
  });

  it.each(['свой', 'чужой', 'старый формат', 'просроченный', 'гость'])(
    'восстановление после проверки владельца — %s',
    async (mode) => {
      populate();
      const data = stored();
      reload();
      if (mode === 'старый формат') delete data.checkoutOwner;
      if (mode === 'просроченный') data.updatedAt = Date.now() - 4 * 86400000;
      if (mode === 'чужой') window.localStorage.setItem('token', 'session-B');
      if (mode === 'гость') {
        window.localStorage.removeItem('token');
        cookies.clear();
      }
      window.localStorage.setItem('setCart', JSON.stringify(data));
      cart().getCartLocalStorage();
      expectClean();
      request.mockResolvedValueOnce(success);
      await header().checkToken();
      if (mode === 'свой') {
        expect(cart()).toMatchObject({
          orderAddr: address,
          comment: address.comment,
          summDiv: 120,
        });
      } else {
        expectClean();
        expect(stored()).not.toHaveProperty('orderAddr', address);
      }
    }
  );

  it('не применяет подтверждение наличными к другой сессии даже после повторного входа', async () => {
    useCartStore.setState({ typePay: { id: 'cash', name: 'Наличными' } });
    request.mockResolvedValueOnce({ st: true });
    const confirming = cart().trueOrderCash(token, 1, 321);
    header().signOut();
    header().acceptAuth({ token }, 'start');
    expect(await confirming).toBe(false);
    expect(request).toHaveBeenCalledOnce();
  });

  it('после выхода удаляет код и подарок, возвращает исходную цену товара', () => {
    cookies.set('promo_name', 'ЛИЧНЫЙ');
    window.sessionStorage.setItem('promo_name', 'ЛИЧНЫЙ');
    useCartStore.setState({
      promoInfo: { promo_name: 'ЛИЧНЫЙ' },
      checkPromo: { st: true, text: '' },
      itemsWithPromo: [
        { item_id: 47, count: 1, disabled: true, one_price: 100, all_price: 0 },
      ],
      allPrice: 300,
    });
    header().signOut();
    expect(cart()).toMatchObject({
      promoInfo: null,
      checkPromo: null,
      itemsWithPromo: [],
      allPrice: 500,
    });
    expect(cookies.has('promo_name')).toBe(false);
    expect(window.sessionStorage.getItem('promo_name')).toBeNull();
    expectClean();
  });

  it('восстанавливает данные при загрузке каталога после проверки входа', () => {
    populate();
    useCartStore.setState({ orderAddr: null, comment: '', summDiv: 0 });
    cart().getCartLocalStorage();
    expect(cart()).toMatchObject({
      orderAddr: address,
      comment: address.comment,
      summDiv: 120,
    });
    expect(stored()).toHaveProperty('orderAddr', address);
  });

  it('при смене аккаунта в другой вкладке не затирает корзину и адрес нового владельца', async () => {
    populate();
    header().acceptAuth({ token: 'session-B' }, 'start');
    cart().setAddrDiv({ id: 9, street: 'Вторая' });
    const fresh = stored();
    useHeaderStoreNew.setState({ token });
    window.localStorage.setItem('setCart', JSON.stringify(fresh));
    cart().setCartLocalStorage();
    request.mockResolvedValueOnce({ st: true, user: { id: 2 } });
    await header().checkToken();
    expect(stored()).toEqual(fresh);
    expect(cart().orderAddr).toEqual({ id: 9, street: 'Вторая' });
    expect(cart().comment).toBe('');
  });

  it('не заменяет адрес, выбранный во время обновления списка', async () => {
    const next = { ...address, id: 9, kv: '16', sum_div: 80 };
    let finish!: (value: unknown) => void;
    request.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const previous = cart().getMySavedAddr('samara', address);
    cart().setAddrDiv(next);
    finish([address, next]);
    await previous;
    expect(cart()).toMatchObject({ orderAddr: next, summDiv: 80 });
  });

  it('при удалении последнего адреса сбрасывает расчёт, при сбое оставляет выбор для повтора', async () => {
    populate();
    request
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ st: false })
      .mockResolvedValueOnce([]);
    for (let i = 0; i < 2; i++) {
      await cart().getMySavedAddr('samara');
      expect(cart()).toMatchObject({
        orderAddr: address,
        addrList: [address],
        summDiv: 120,
      });
    }
    await cart().getMySavedAddr('samara');
    expect(cart()).toMatchObject({
      orderAddr: null,
      addrList: [],
      summDiv: 0,
      point_id: null,
      comment: '',
    });
    expect(stored().orderAddr).toBeNull();
  });

  it.each(['новый запрос', 'город', 'повторный вход'])(
    'игнорирует старый список адресов — %s',
    async (change) => {
      let finish!: (value: unknown) => void;
      request
        .mockReturnValueOnce(
          new Promise((resolve) => {
            finish = resolve;
          })
        )
        .mockResolvedValueOnce([]);
      const previous = cart().getMySavedAddr('samara', address);
      if (change === 'новый запрос') await cart().getMySavedAddr('samara');
      if (change === 'город') {
        useCitiesStore.setState({ thisCity: 'togliatti' });
        useCitiesStore.setState({ thisCity: 'samara' });
      }
      if (change === 'повторный вход') {
        header().signOut();
        header().acceptAuth({ token }, 'start');
      }
      finish([address]);
      await previous;
      expectClean();
    }
  );
});

describe('Проверка сессии', () => {
  it('при отказе сервера удаляет обе копии токена и закрывает оформление', async () => {
    populate();
    request.mockResolvedValueOnce({ st: false });
    await header().checkToken();
    expect(header()).toMatchObject({
      token: '',
      sessionCheck: 'expired',
      userName: '',
    });
    expect(window.localStorage.getItem('token')).toBeNull();
    expect(cookies.has('token')).toBe(false);
    expectClean();
  });

  it.each([
    null,
    { st: false, transport_error: true },
    { st: true },
    { user: [] },
  ])('сбой проверки %j позволяет повторить вход', async (failure) => {
    reload();
    request.mockResolvedValueOnce(failure).mockResolvedValueOnce(success);
    await header().checkToken();
    expect(header().sessionCheck).toBe('unavailable');
    expect(window.localStorage.getItem('token')).toBe(token);
    await header().checkToken();
    expect(header()).toMatchObject({ sessionCheck: 'ready', token });
  });

  it('отложенная авторизация Яндекса не восстанавливает старую сессию после выхода', async () => {
    request.mockResolvedValueOnce({ st: true, token: 'previous-account' });
    const check = header().yandexAuthCheck('test-code');
    header().signOut();
    await check;
    expect(header().token).toBe('');
    expect(window.localStorage.getItem('token')).toBeNull();
  });

  it.each([true, false])(
    'запоздалый результат проверки А (успех %s) не влияет на вход Б',
    async (ok) => {
      let finish!: (value: unknown) => void;
      request.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = resolve;
        })
      );
      const previous = header().checkToken();
      header().signOut();
      header().acceptAuth({ token: 'session-B' }, 'start');
      finish(ok ? success : { st: false });
      await previous;
      expect(header()).toMatchObject({
        sessionCheck: 'ready',
        token: 'session-B',
      });
      expect(window.localStorage.getItem('token')).toBe('session-B');
    }
  );
});
