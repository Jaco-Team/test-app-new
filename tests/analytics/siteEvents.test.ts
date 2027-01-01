import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiAction } from '@/site/shared/api/requests';
import {
  api,
  beginAuthFlow,
  beginPaymentFlow,
  endAuthFlow,
  endPaymentFlow,
  trackAuthClientEvent,
  trackPaymentClientEvent,
} from '@/site/shared/api/client';
import { trackCheckoutStep } from '@/site/shared/analytics/checkoutSteps';
import {
  checkoutIdFor,
  clearCheckoutId,
} from '@/site/shared/lib/checkoutIdentity';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { changePromotionQuantity } from '@/site/features/promotion/model/promotionActions';

type Reply = {
  data: unknown;
  status?: number;
  headers?: Record<string, string>;
};
type Post = (
  url: string,
  body: string,
  config: { timeout: number }
) => Promise<Reply>;

// Перехватываем готовое тело запроса после сериализации в общем API-клиенте.
const post = vi.hoisted(() => vi.fn<Post>());
vi.mock('axios', () => ({ default: { post } }));
vi.mock('js-cookie', () => ({
  default: { get: vi.fn(), set: vi.fn(), remove: vi.fn() },
}));
vi.mock('@sentry/nextjs', () => ({ addBreadcrumb: vi.fn() }));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  isCustomSentryMonitoringEnabled: () => false,
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original()),
  persist: (initializer: unknown) => initializer,
}));

const track = vi.fn();
const ym = vi.fn();
const vid = '352aac38-7dd2-4c0f-b7f5-d1997ac79461';
const sid = '6294da55-c09a-4b79-9a05-4e317fab1623';
const number = '80000000000';
const token = 'private-session';
const city = 'samara';

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

function requests(
  type: ApiAction | 'client_event' | 'payment_event'
): Record<string, string>[] {
  return post.mock.calls.flatMap(([url, body]) => {
    const data = Object.fromEntries(new URLSearchParams(body));
    return data.type === type
      ? [{ endpoint: url.split('/').pop() ?? '', ...data }]
      : [];
  });
}

function expectPrivateFieldsRemoved(value: unknown) {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('private-');
  expect(serialized).not.toContain(number);
}

beforeEach(() => {
  vi.stubGlobal('document', { cookie: `vid=${vid}; sid=${sid}` });
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
    location: {
      pathname: '/samara/cart',
      search: '?token=private-query',
      hash: '#private-url',
    },
    navigator: { onLine: true },
    umami: { track },
    ym,
    dataLayer: [],
    tgp: vi.fn(),
    ymDataLayer: [],
  });
  post.mockReset().mockResolvedValue({ data: { st: true }, status: 200 });
  track.mockClear();
  ym.mockClear();
  useCitiesStore.setState({ thisCity: city });
  useHeaderStoreNew.setState({ token, token_tmp: 'private-guest' });
});

afterEach(() => {
  useCartStore.getState().resetPaidConfirmation();
  vi.unstubAllEnvs();
  endAuthFlow();
  endPaymentFlow();
  clearCheckoutId();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('site_events', () => {
  it.each(['online', 'sbp'])(
    'повторный возврат после %s не дублирует ни один канал покупки',
    async (method) => {
      vi.stubEnv('NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID', 'test-purchase');
      vi.stubEnv('NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID', 'test-add');
      const pending = { orderId: 123, pointId: 5, city, method };
      const order = {
        order_id: 123,
        point_id: 5,
        type_order_: 2,
        sum_order: 410,
      };
      const { registerPaidOrder, startPaidConfirmation } =
        useCartStore.getState();
      post.mockImplementation(async (_, body) => {
        switch (new URLSearchParams(body).get('type')) {
          case 'confirm_paid_order':
            return { data: { st: true, status: 'confirmed' } };
          case 'get_order':
            return {
              data: {
                order,
                order_items: [{ item_id: 2, price: 410, count: 1 }],
              },
            };
          case 'get_my_orders_new_':
            return { data: { order_list: [order] } };
          case 'get_my_count_orders_promos':
            return { data: { count_orders: 1, count_promo: 0 } };
          default:
            return { data: { st: true } };
        }
      });

      registerPaidOrder(pending, token);
      await Promise.all([startPaidConfirmation(), startPaidConfirmation()]);
      // Новая вкладка, общая localStorage, повторное подтверждение с теми же ID.
      vi.stubGlobal('window', { ...window, sessionStorage: storage() });
      registerPaidOrder(pending, token);
      await startPaidConfirmation({ retry: true });

      expect(requests('confirm_paid_order')).toHaveLength(2);
      expect(requests('create_order_pre')).toHaveLength(0);
      expect(
        requests('save_user_actions').map((action) => action.event)
      ).toEqual(method === 'online' ? ['true_pay_online_order'] : []);
      const goals = ['purchase', 'pay_order', 'pay_order_pic_' + method];
      expect(track.mock.calls.map(([event]) => event)).toEqual(goals);
      expect(ym.mock.calls.map((call) => call.slice(0, 3))).toEqual(
        goals.flatMap((goal) => [
          [47085879, 'reachGoal', goal],
          [100325084, 'reachGoal', goal],
        ])
      );
      expect(window.tgp).toHaveBeenCalledExactlyOnceWith(
        'event',
        'test-purchase'
      );
      expect(window.ymDataLayer).toHaveLength(1);
      expect(window.ymDataLayer).toMatchObject([
        {
          ecommerce: { purchase: { actionField: { id: '123', revenue: 410 } } },
        },
      ]);
    }
  );

  it('пишет одно добавление из акции и пропускает повтор при лимите товара', async () => {
    vi.stubEnv('NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID', 'test-add');
    vi.stubEnv('NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID', 'test-purchase');
    const original = useCartStore.getState();
    const item = { id: 231, cat_id: 14, price: 410, name: 'Пицца' };
    useCartStore.setState({
      allItems: [item],
      items: [],
      itemsCount: 0,
      promoInfo: null,
    });
    try {
      for (let i = 0; i < 2; i++) {
        changePromotionQuantity({
          item,
          add: true,
          city,
          source: 'home',
          title: 'Акция',
          mobile: false,
        });
      }
      await Promise.resolve();
      expect(
        requests('save_user_actions').map((action) => action.event)
      ).toEqual(['plus_item']);
      expect(track.mock.calls.map(([event]) => event)).toEqual([
        'product_add',
        'add_to_cart',
        'active_actia_all',
        'active_actia_home',
      ]);
      expect(
        ym.mock.calls
          .filter((call) => call[2] === 'add_to_cart')
          .map((call) => call[0])
      ).toEqual([47085879, 100325084]);
      expect(window.tgp).toHaveBeenCalledExactlyOnceWith('event', 'test-add');
      expect(window.ymDataLayer).toHaveLength(1);
    } finally {
      useCartStore.setState(original);
    }
  });

  it('пишет одно действие на вызов и отделяет идентификаторы клиента от данных события', async () => {
    const { saveUserActions } = useProfileStore.getState();
    await saveUserActions('open_item_home', '  Ролл\n с  рыбой  ', 349, 47);
    await saveUserActions('plus_item', 'Ролл с рыбой', 349, 47);
    await saveUserActions('minus_item', 'Ролл с рыбой', 349, 47);
    await saveUserActions('open_card');
    await saveUserActions('cart_confirm', '', 349);
    const events = requests('save_user_actions');
    expect(events.map(({ event, data }) => [event, data])).toEqual([
      ['open_item_home', 'Ролл с рыбой'],
      ['plus_item', 'Ролл с рыбой'],
      ['minus_item', 'Ролл с рыбой'],
      ['open_card', ''],
      ['cart_confirm', ''],
    ]);
    for (const event of events) {
      expect(event).toMatchObject({
        endpoint: 'profile',
        city_id: city,
        user_id: token,
        user_token: 'private-guest',
      });
      expectPrivateFieldsRemoved(event.data);
    }
    expect(post).toHaveBeenCalledTimes(5);
  });

  it('не записывает повторно проверку промокода, если его удалили до получения ответа', async () => {
    let finish!: (response: Reply) => void;
    post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    const { getInfoPromo } = useCartStore.getState();
    const pending = getInfoPromo(' ОЖИДАНИЕ ', city);
    await getInfoPromo('', city);
    finish({ data: { st: false } });
    await pending;
    await getInfoPromo(' СЕТ ', city);
    expect(requests('get_promo')).toMatchObject([
      { promo_name: 'ОЖИДАНИЕ', city_id: city },
      { promo_name: 'СЕТ', city_id: city },
    ]);
    expect(requests('save_user_actions')).toMatchObject([
      { event: 'remove_promo', data: '' },
      { event: 'check_promo', data: 'СЕТ' },
    ]);
    expect(post).toHaveBeenCalledTimes(4);
  });

  it('сохраняет checkout_id и метки визита от открытия гостевой корзины до ответа сервера', async () => {
    const context = { city, typeOrder: 'dev' };
    await trackCheckoutStep('opened', context);
    const checkout_id = checkoutIdFor(city);
    await trackCheckoutStep('stopped', { ...context, reason: 'auth' });
    const signedIn = { ...context, payment: 'sbp', token };
    await trackCheckoutStep('submitted', signedIn);
    await trackCheckoutStep('rejected', {
      ...signedIn,
      reason: 'Закрыто | до 10:00',
    });
    const steps = requests('save_user_actions');
    const data = steps.map(({ data }) => data);
    expect(data).toEqual([
      `step=opened|checkout_id=${checkout_id}|type=dev|vid=${vid}|sid=${sid}`,
      `step=stopped|checkout_id=${checkout_id}|type=dev|reason=auth|vid=${vid}|sid=${sid}`,
      `step=submitted|checkout_id=${checkout_id}|type=dev|pay=sbp|vid=${vid}|sid=${sid}`,
      `step=rejected|checkout_id=${checkout_id}|type=dev|pay=sbp|reason=Закрыто до 10:00|vid=${vid}|sid=${sid}`,
    ]);
    expect(steps.map((step) => step.user_id)).toEqual(['', '', token, token]);
    for (const step of steps)
      expect(step).toMatchObject({
        event: 'checkout_step',
        endpoint: 'profile',
        city_id: city,
      });
    expect(track).toHaveBeenCalledExactlyOnceWith('checkout_opened', {
      checkout_id,
    });
    expectPrivateFieldsRemoved([data, track.mock.calls]);
    expect(post).toHaveBeenCalledTimes(4);
  });

  it('не повторяет запись после потери ответа и не останавливает оформление', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    post.mockRejectedValue({ code: 'ERR_NETWORK' });
    await expect(
      trackCheckoutStep('submitted', { city, token })
    ).resolves.toBeUndefined();
    expect(post).toHaveBeenCalledTimes(1);
    expect(requests('save_user_actions')).toHaveLength(1);
  });
});

describe('авторизация', () => {
  it.each([
    [{ type: 'site_login', number, pwd: 'private-password' }, 'password'],
    [
      { type: 'create_profile', number, delivery_channel: 'call', token },
      'login_sms',
    ],
    [
      { type: 'sendsmsrp', number, delivery_channel: 'sms', token },
      'login_sms',
    ],
    [{ type: 'check_profile', number, cod: 'private-otp' }, 'otp'],
    [{ type: 'check_recovery_code', number, cod: 'private-otp' }, 'otp'],
    [
      {
        type: 'set_recovery_pwd',
        number,
        reset_token: 'private-reset',
        pwd: 'private-password',
      },
      'password',
    ],
    [{ type: 'getYaLinkAuth', city }, 'yandex'],
    [{ type: 'checkAuthYandex', code: 'private-oauth' }, 'yandex'],
  ] as const)(
    'одна пара событий и один результат авторизации, сценарий %#',
    async (request, screen) => {
      const flow_id = beginAuthFlow();
      post.mockResolvedValue({
        data: {
          st: true,
          token: 'private-token',
          reset_token: 'private-reset',
          link: 'https://oauth.yandex.ru/authorize',
          retry_after: 60,
        },
      });
      await api('auth', request);
      const action = request.type.toLowerCase();
      expect(requests(request.type)).toMatchObject([
        { endpoint: 'auth', flow_id, vid, sid },
      ]);
      const events = requests('client_event');
      expect(events).toMatchObject([
        {
          client_stage: 'request_started',
          auth_action: action,
          flow_id,
          screen,
        },
        {
          client_stage: 'request_finished',
          auth_action: action,
          flow_id,
          screen,
          outcome: 'success',
        },
      ]);
      // Номер допустим только в отдельном поле собственного API для привязки попытки.
      for (const { number: phone, ...event } of events) {
        expect(phone).toBe('number' in request ? number : undefined);
        expect(event).toMatchObject({ endpoint: 'auth', path: '/samara/cart' });
        expectPrivateFieldsRemoved(event);
      }
      expect(track).toHaveBeenCalledExactlyOnceWith('auth_result', {
        action,
        ok: true,
      });
      expectPrivateFieldsRemoved(track.mock.calls);
      expect(post).toHaveBeenCalledTimes(3);
    }
  );

  it('при сбое входа не отправляет пароль повторно и пишет один результат', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.useFakeTimers();
    post
      .mockResolvedValueOnce({ data: {} })
      .mockRejectedValueOnce({ code: 'ERR_NETWORK' });
    const login = api('auth', {
      type: 'site_login',
      number,
      pwd: 'private-password',
    });
    await vi.runAllTimersAsync();
    await expect(login).resolves.toMatchObject({
      st: false,
      transport_error: true,
    });
    expect(requests('site_login')).toHaveLength(1);
    expect(requests('client_event').map((event) => event.client_stage)).toEqual(
      ['request_started', 'request_network_error']
    );
    expect(track).toHaveBeenCalledExactlyOnceWith('auth_result', {
      action: 'site_login',
      ok: false,
      error_code: 'network_error',
    });
  });

  it('выбор канала до отправки кода ещё не считается результатом входа', async () => {
    post.mockResolvedValue({
      data: {
        st: false,
        error_code: 'delivery_channel_required',
        channel_selection_required: true,
      },
    });
    await api('auth', {
      type: 'create_profile',
      number,
      delivery_channel: 'call',
    });
    expect(requests('client_event')[1]).toMatchObject({
      outcome: 'pending',
      reason: 'delivery_channel_required',
    });
    expect(track).not.toHaveBeenCalled();
  });

  it('при обрыве связи не запрашивает второй код и пишет единственный результат', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    post
      .mockResolvedValueOnce({ data: {} })
      .mockRejectedValueOnce({ code: 'ETIMEDOUT', message: 'private-error' });
    const result = await api('auth', {
      type: 'sendsmsrp',
      number,
      delivery_channel: 'sms',
      token,
    });
    expect(result).toMatchObject({ st: false, transport_error: true });
    expect(requests('sendsmsrp')).toHaveLength(1);
    const events = requests('client_event');
    expect(events).toMatchObject([
      { client_stage: 'request_started' },
      {
        client_stage: 'request_network_error',
        outcome: 'error',
        network_code: 'ETIMEDOUT',
      },
    ]);
    expect(JSON.stringify(events)).not.toContain('private-');
    expect(track).toHaveBeenCalledExactlyOnceWith('auth_result', {
      action: 'sendsmsrp',
      ok: false,
      error_code: 'network_error',
    });
  });
});

it.each(['online', 'sbp'])(
  'отделяет данные заказа от событий оплаты %s',
  async (typePay) => {
    const payment_flow_id = beginPaymentFlow();
    const checkout_id = checkoutIdFor(city);
    post.mockResolvedValue({
      data: {
        st: true,
        order_id: 234,
        check: {
          order: { order_id: 234, point_id: 5 },
          items: [{ id: 1, count: 1, price: 250 }],
        },
        pay: {
          pay: {
            confirmation:
              typePay === 'online'
                ? { confirmation_token: 'private-widget' }
                : { confirmation_url: 'https://yoomoney.ru/private-widget' },
          },
        },
      },
    });
    await api('cart', {
      type: 'create_order_pre',
      token,
      city_id: 1,
      checkout_id,
      typePay,
      point_id: 5,
      typeOrder: 0,
      dateTimeOrder: '',
      free_drive: 0,
      sdacha: 0,
      rtoken: 0,
      addr: 'private-address',
      cart: 'private-items',
      comment: 'private-comment',
      promoName: 'private-promo',
      ytoken: 'private-captcha',
    });
    expect(requests('create_order_pre')).toMatchObject([
      { checkout_id, payment_flow_id },
    ]);
    const events = requests('payment_event');
    expect(events).toMatchObject([
      {
        endpoint: 'cart',
        client_stage: 'request_started',
        payment_method: typePay,
        payment_flow_id,
      },
      {
        endpoint: 'cart',
        client_stage: 'request_finished',
        order_id: '234',
        payment_flow_id,
        outcome: 'success',
      },
    ]);
    expect(track).toHaveBeenCalledExactlyOnceWith('checkout_payment_started', {
      checkout_id,
      payment_flow_id,
      payment_method: typePay === 'online' ? 'card' : 'sbp',
      point_id: 5,
      order_id: 234,
    });
    expectPrivateFieldsRemoved([events, track.mock.calls]);
    expect(post).toHaveBeenCalledTimes(3);
  }
);

it.each(['stars', 'emoji'])(
  'скрывает ключ формы %s в диагностике входа и оплаты',
  (form) => {
    window.location.pathname = `/feedback/${form}/private-link`;
    trackAuthClientEvent('modal_closed');
    trackPaymentClientEvent('payment_form_closed');
    const events = [...requests('client_event'), ...requests('payment_event')];
    expect(events.map((event) => event.path)).toEqual([
      `/feedback/${form}`,
      `/feedback/${form}`,
    ]);
    expectPrivateFieldsRemoved(events);
  }
);
