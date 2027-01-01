import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { addressVerificationKey } from '@/site/shared/lib/streetAddress';
import { api } from '@/site/shared/api/client';
import { setUser } from '@sentry/nextjs';
import { siteApiMock } from '../shared/siteApiMock';

vi.mock('@/site/shared/api/client', () => ({
  api: vi.fn(),
  apiAddress: vi.fn(),
  endPaymentFlow: vi.fn(),
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));
vi.mock('@sentry/nextjs', () => ({
  setUser: vi.fn(),
  setTag: vi.fn(),
  setContext: vi.fn(),
}));

const request = siteApiMock(api);
const profile = useProfileStore.getState;
const load = (force = false) =>
  profile().getUserInfo('profile', 'samara', 'token', force);
const open = (id: number) =>
  profile().getOrder('zakazy', 'samara', 'token', id, 1);
const promos = () => profile().getPromoList('promokody', 'samara', 'token');
const ym = vi.fn();
const alert = vi.fn();

function pending() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise((done) => {
    resolve = done;
  });
  request.mockReturnValueOnce(promise);
  return resolve;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', { ym, dataLayer: [], setTimeout, clearTimeout });
  useCitiesStore.setState({ thisCity: 'samara' });
  useHeaderStoreNew.setState({ token: 'token', setActiveModalAlert: alert });
  useProfileStore.setState(useProfileStore.getInitialState(), true);
  useCartStore.setState(
    { ...useCartStore.getInitialState(), setCartLocalStorage: vi.fn() },
    true
  );
  vi.clearAllMocks();
  request.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('данные личного кабинета', () => {
  it.each(['обрыв', 'отказ', 'нет заказа'])(
    'ошибка деталей (%s) сохраняет историю, повтор открывает выбранный заказ',
    async (failure) => {
      const history = [{ order_id: 8, point_id: 1 }];
      useProfileStore.setState({ orderList: history });
      if (failure === 'обрыв')
        request.mockRejectedValueOnce(new Error('offline'));
      else request.mockResolvedValueOnce({ st: failure !== 'отказ' });
      await open(8);
      expect(profile()).toMatchObject({
        openModal: false,
        orderDetailsError: { city: 'samara', order_id: 8, point_id: 1 },
        orderList: history,
      });
      request.mockResolvedValueOnce({ st: true, order: { order_id: 8 } });
      await open(8);
      expect(profile()).toMatchObject({
        openModal: true,
        orderDetailsError: null,
        modalOrder: { order: { order_id: 8, point_id: 1 } },
      });
    }
  );

  it('поздняя ошибка другого заказа не перекрывает уже открытый заказ', async () => {
    const reject = pending();
    const first = open(4);
    request.mockResolvedValueOnce({ st: true, order: { order_id: 8 } });
    await open(8);
    reject({ st: false });
    await first;
    expect(profile().orderDetailsError).toBeNull();
    expect(profile().modalOrder.order?.order_id).toBe(8);
  });

  it.each([1, 0])(
    'потерянный ответ отмены сверяется с заказом, is_delete=%i',
    async (is_delete) => {
      useProfileStore.setState({
        openModal: true,
        dataOrder: { order_id: 7, point_id: 1 },
        getOrderList: vi.fn(),
      });
      request
        .mockResolvedValueOnce({ st: false, transport_error: true })
        .mockResolvedValueOnce({ order: { is_delete } });
      await profile().orderDel('zakazy', 'token', 'Изменились планы');
      expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
        'close_order',
        'get_order',
      ]);
      expect(profile().openModal).toBe(!is_delete);
      expect(alert).toHaveBeenCalledTimes(is_delete ? 0 : 1);
    }
  );

  it.each([true, false])(
    'после таймаута удаления проверяет список адресов, удалён=%s',
    async (deleted) => {
      useProfileStore.setState({ streets: [{ id: 8 }] });
      useCartStore.setState({ addrList: [{ id: 8 }], getMySavedAddr: vi.fn() });
      request
        .mockResolvedValueOnce({ st: false, transport_error: true })
        .mockResolvedValueOnce({
          user: { id: 4 },
          streets: deleted ? [] : [{ id: 8 }],
        });
      await profile().delAddr(8, 'token');
      expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
        'del_my_addr',
        'get_my_info',
      ]);
      expect(profile().streets).toHaveLength(deleted ? 0 : 1);
      expect(useCartStore.getState().addrList).toHaveLength(deleted ? 0 : 1);
      expect(alert).toHaveBeenCalledTimes(deleted ? 0 : 1);
    }
  );

  it('шапка и кабинет ждут один запрос, сохранение запускает новый', async () => {
    const stale = pending();
    const first = load();
    expect(load()).toBe(first);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockResolvedValueOnce({
      user: { id: 2, name: 'Оля' },
      streets: [{ id: 45 }],
    });
    await load(true);
    stale({ user: { id: 1 }, streets: [] });
    await first;
    expect(profile()).toMatchObject({
      userInfo: { id: 2 },
      shortName: 'О',
      streets: [{ id: 45 }],
    });
    expect(setUser).toHaveBeenCalledTimes(1);
    expect(window.dataLayer).toEqual([{ event: 'userId', user_id: '2' }]);
    request.mockResolvedValueOnce({ st: false });
    await load();
    expect(profile().userInfo.id).toBe(2);
  });

  it.each([
    'вход с тем же токеном',
    'другой аккаунт',
    'возврат в прежний город',
  ])(
    '%s сбрасывает личные данные и не принимает старые ответы',
    async (transition) => {
      useProfileStore.setState({
        userInfo: { id: 1 },
        streets: [{ id: 2 }],
        count_orders: 4,
        count_promo: 5,
        addressInput: 'Тест',
        openModalAddress: true,
        isOpenModalAddr: true,
        chooseAddrStreet: { id: 1 },
        orderList: [{ id: 3 }],
        openModal: true,
        openModalDelete: true,
        modalOrder: { order: { id: 3 } },
        dataOrder: { order_id: 3 },
        promoListActive: [{ id: 1 }],
        promoListOld: [{ id: 2 }],
      });
      const staleUser = pending();
      const user = load();
      const stalePromo = pending();
      const promo = promos();
      const staleHistory = pending();
      const history = profile().getOrderList('zakazy', 'samara', 'token');
      await Promise.resolve();
      const staleOrder = pending();
      const order = open(4);
      if (transition === 'возврат в прежний город') {
        useCitiesStore.setState({ thisCity: 'togliatti' });
        useCitiesStore.setState({ thisCity: 'samara' });
      } else if (transition === 'другой аккаунт') {
        useHeaderStoreNew.setState({ token: 'second' });
      } else {
        useHeaderStoreNew.setState({ token: '' });
        useHeaderStoreNew.setState({ token: 'token' });
      }
      staleUser({ user: { id: 1 }, streets: [{ id: 2 }] });
      stalePromo({ active_list: [{ id: 1 }], old_list: [{ id: 2 }] });
      staleHistory({ order_list: [{ id: 3 }] });
      staleOrder({ order: { id: 4 } });
      await Promise.all([user, promo, history, order]);
      expect(profile()).toMatchObject({
        shortName: '',
        streets: [],
        count_orders: 0,
        count_promo: 0,
        addressInput: '',
        openModalAddress: false,
        isOpenModalAddr: false,
        orderList: [],
        orderListState: 'idle',
        openModal: false,
        openModalDelete: false,
        dataOrder: null,
        promoListActive: [],
        promoListOld: [],
      });
      expect(profile().userInfo).toEqual({});
      expect(profile().modalOrder).toEqual({});
      expect(profile().chooseAddrStreet).toEqual({});
      expect(window.dataLayer).toEqual([]);
      expect(setUser).not.toHaveBeenCalledWith({ id: '1' });
      expect(ym).not.toHaveBeenCalled();
      request.mockResolvedValueOnce({ user: { id: 9 } });
      await profile().getUserInfo(
        'profile',
        'samara',
        useHeaderStoreNew.getState().token
      );
      expect(profile().userInfo.id).toBe(9);
    }
  );

  it('не передаёт прежний ID в Метрику после выхода', async () => {
    request.mockResolvedValueOnce({ user: { id: 2 } });
    await load();
    expect(ym).toHaveBeenCalledWith(expect.any(Number), 'userParams', {
      UserID: '2',
    });
    useHeaderStoreNew.setState({ token: '' });
    vi.advanceTimersByTime(1000);
    expect(ym).not.toHaveBeenCalledWith(expect.any(Number), 'setUserID', '2');
  });

  it('из двух ответов промокодов принимает только самый свежий', async () => {
    const stale = pending();
    const first = promos();
    request.mockResolvedValueOnce({ active_list: [{ id: 2 }], old_list: [] });
    await promos();
    stale({ active_list: [{ id: 1 }] });
    await first;
    expect(profile().promoListActive).toEqual([{ id: 2 }]);
  });

  it('запоздавшие открытие и опрос не меняют выбранный заказ и не открывают его снова', async () => {
    const stale = pending();
    const first = open(1);
    request.mockResolvedValueOnce({ order: { id: 2 } });
    await open(2);
    stale({ order: { id: 1 } });
    await first;
    expect(profile().modalOrder.order?.order_id).toBe(2);
    const stalePoll = pending();
    const poll = profile().getOrderRefresh('zakazy', 'samara', 'token');
    profile().closeOrder();
    stalePoll({ order: { id: 2 } });
    await poll;
    expect(profile().modalOrder).toEqual({});
    expect(profile().openModal).toBe(false);
  });

  it('ответ отмены старого заказа не закрывает новый заказ', async () => {
    request.mockResolvedValueOnce({ order: {} });
    await open(1);
    profile().openModalDel(1, 1);
    const cancel = pending();
    const del = profile().orderDel('zakazy', 'token', 'Изменились планы');
    request.mockResolvedValueOnce({ order: {} });
    await open(2);
    cancel({ st: true });
    await del;
    expect(profile().openModal).toBe(true);
    expect(profile().modalOrder.order?.order_id).toBe(2);
    expect(ym).not.toHaveBeenCalled();
  });

  it('привязывает событие выхода к сессии, в которой его вызвали', async () => {
    request.mockResolvedValueOnce({ st: true });
    const sending = profile().saveUserActions('user_log_out');
    useHeaderStoreNew.setState({ token: 'next' });
    await sending;
    expect(request).toHaveBeenCalledWith(
      'profile',
      expect.objectContaining({
        type: 'save_user_actions',
        event: 'user_log_out',
        user_id: 'token',
      })
    );
  });

  it('редактирование адреса другого города не переключает город заказа', async () => {
    useCitiesStore.setState({
      thisCityList: [{ id: 2, name: 'Тольятти', link: 'togliatti' }],
    });
    useCartStore.setState({ orderAddr: { id: 9 } });
    request.mockResolvedValueOnce({
      city: 2,
      city_center: [53.5, 49.2],
      zones: [],
      this_info: { id: 8 },
    });
    await profile().setActiveAddressModal(true, 8, 'togliatti');
    expect(useCitiesStore.getState().thisCity).toBe('samara');
    useProfileStore.setState({
      addressInput: 'Тест, 15',
      street_id: 7,
      addressVerifiedKey: addressVerificationKey('Тест, 15', '', 2),
    });
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: { id: 4 } });
    await profile().updateAddr('', false, '', '12', '', 'token', false, '', 2);
    expect(request).toHaveBeenCalledWith(
      'profile',
      expect.objectContaining({ type: 'update_addr', city_id: 2 })
    );
    expect(request).toHaveBeenCalledWith(
      'profile',
      expect.objectContaining({ type: 'get_my_info', city_id: 'samara' })
    );
    expect(request).not.toHaveBeenCalledWith('cart', expect.anything());
    expect(useCartStore.getState().orderAddr).toEqual({ id: 9 });
  });

  it.each(['saveNewAddr', 'updateAddr'] as const)(
    '%s уточняет id и квартиру для одного дома',
    async (method) => {
      const refresh = vi.fn();
      useCartStore.setState({ getMySavedAddr: refresh });
      useProfileStore.setState({
        active_city: 1,
        addressLoadCity: 'samara',
        infoAboutAddr: { id: 8 },
        chooseAddrStreet: { street: 'Тест', home: '15' },
        addressInput: 'Тест, 15',
        street_id: 7,
        addressVerifiedKey: addressVerificationKey('Тест, 15', '', 1),
      });
      request
        .mockResolvedValueOnce({ st: true, addr: { id: 9 } })
        .mockResolvedValueOnce({ user: { id: 4 } });
      await profile()[method]('', false, '', '12', '', 'token', false, '', 1);
      expect(refresh).toHaveBeenCalledWith(1, {
        street: 'Тест',
        home: '15',
        kv: '12',
        id: method === 'saveNewAddr' ? 9 : 8,
      });
    }
  );

  it('удаление последнего адреса очищает профиль и выбранный адрес даже при сбое перечитывания', async () => {
    const address = { id: '42', kv: '5' };
    useProfileStore.setState({ streets: [address] });
    useCartStore.setState({
      orderAddr: address,
      addrList: [address],
      summDiv: 30,
    });
    request.mockResolvedValueOnce({ st: false });
    await profile().delAddr(42, 'token');
    expect(alert).toHaveBeenCalledOnce();
    expect(profile().streets).toEqual([address]);
    expect(useCartStore.getState().orderAddr).toEqual(address);
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValue({ st: false });
    await profile().delAddr(42, 'token');
    expect(profile().streets).toEqual([]);
    expect(useCartStore.getState()).toMatchObject({
      orderAddr: null,
      addrList: [],
      summDiv: 0,
    });
    expect(request).toHaveBeenCalledWith(
      'cart',
      expect.objectContaining({ type: 'get_my_saved_addr' })
    );
  });
});
