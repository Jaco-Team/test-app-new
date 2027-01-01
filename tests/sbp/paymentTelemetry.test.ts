import { required } from '../shared/required';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('axios', () => ({ default: { post: vi.fn() } }));
vi.mock('js-cookie', () => ({ default: { get: vi.fn() } }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  emitInternetIssue: vi.fn(),
  getClientNetworkContext: vi.fn(),
  isCustomSentryMonitoringEnabled: vi.fn(),
}));

import axios from 'axios';
import Cookies from 'js-cookie';
import { api, trackPaymentClientEvent } from '../../site/shared/api/client';
import {
  checkoutIdFor,
  orderCheckoutData,
} from '@/site/shared/lib/checkoutIdentity';

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
  };
}

function sentPayload() {
  return Object.fromEntries(
    new URLSearchParams(String(vi.mocked(axios.post).mock.lastCall?.[1]))
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked<(name: string) => string | undefined>(Cookies.get).mockReturnValue(
    undefined
  );
  vi.mocked(axios.post).mockResolvedValue({});
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
    navigator: { onLine: true, connection: { effectiveType: '4g' } },
    location: { pathname: '/togliatti/cart' },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('начало онлайн-оплаты в Umami', () => {
  const flow = 'e37dab9d-3e46-4afe-b95e-adc25dc14c25';
  const create = {
    type: 'create_order_pre',
    token: 'test-token',
    city_id: 1,
    promoName: '',
    sdacha: 0,
    comment: '',
    typeOrder: 1,
    dateTimeOrder: '',
    cart: '[]',
    free_drive: 0,
    ytoken: '',
    rtoken: 0,
    typePay: 'cash',
    payment_flow_id: flow,
    point_id: 7,
  } as const;
  const retry = {
    type: 'retry_sbp_payment' as const,
    token: 'test-token',
    payment_flow_id: flow,
    point_id: 7,
    order_id: 240,
  };

  beforeEach(() => {
    window.umami = { track: vi.fn() };
  });

  function created(order_id: number, method: string) {
    return {
      st: true,
      order_id,
      $myCart: method,
      check: {
        order: { order_id, point_id: 7 },
        items: [{ id: 11, count: 1, price: 250 }],
      },
      pay:
        method === 'cash'
          ? null
          : {
              pay: {
                confirmation: {
                  confirmation_url: 'https://yoomoney.ru/test-payment',
                },
              },
            },
    };
  }

  async function send(
    request: import('@/site/shared/api/client').ApiRequest,
    response: unknown,
    malformed = false
  ) {
    vi.mocked(axios.post).mockImplementation(async (_url, body) => ({
      data:
        new URLSearchParams(String(body)).get('type') === request.type
          ? response
          : {},
    }));
    const result = await api('cart', request);
    if (malformed)
      expect(result).toMatchObject({
        st: false,
        error_code: 'invalid_response',
      });
    else expect(result).toEqual(response);
    return window.umami?.track;
  }

  it.each(['cash', 'sbp', 'online', 'pay_page'])(
    'закрепляет checkout_id за заказом при оплате %s',
    async (typePay) => {
      const checkout_id = checkoutIdFor('samara');
      const order_id = 666;
      const track = await send(
        { ...create, checkout_id, typePay },
        created(order_id, typePay)
      );
      expect(orderCheckoutData(7, order_id)).toEqual({ checkout_id });
      expect(checkoutIdFor('samara')).not.toBe(checkout_id);
      if (typePay === 'cash') expect(track).not.toHaveBeenCalled();
      else
        expect(track).toHaveBeenCalledWith(
          'checkout_payment_started',
          expect.objectContaining({ checkout_id })
        );
      await send(
        { ...retry, order_id, payment_flow_id: 'next-attempt' },
        {
          st: true,
          status: 'pending',
          confirmation_url: 'https://yoomoney.ru/test-payment',
        }
      );
      expect(track).toHaveBeenLastCalledWith(
        'checkout_payment_started',
        expect.objectContaining({
          payment_flow_id: 'next-attempt',
          checkout_id,
        })
      );
    }
  );

  it('не закрепляет номер из отвергнутого запроса за корзиной', async () => {
    const checkout_id = checkoutIdFor('samara');
    await send(
      { ...create, checkout_id, typePay: 'cash' },
      { st: false, order_id: 667 }
    );
    expect(orderCheckoutData(7, 667)).toEqual({});
    expect(checkoutIdFor('samara')).toBe(checkout_id);
  });

  it.each([
    [{ ...create, typePay: 'online' }, created(240, 'online'), 'card'],
    [
      {
        ...create,
        typePay: 'online',
        payment_confirmation: 'redirect' as const,
      },
      created(240, 'online'),
      'card',
    ],
    [{ ...create, typePay: 'pay_page' }, created(240, 'pay_page'), 'card'],
    [{ ...create, typePay: 'sbp' }, created(240, 'sbp'), 'sbp'],
    [
      retry,
      {
        st: true,
        status: 'pending',
        confirmation_url: 'https://yoomoney.ru/test-payment',
      },
      'sbp',
    ],
  ])(
    'связывает успешный ответ %j с заказом',
    async (request, response, method) => {
      const track = await send(
        { ...request, token: 'private-test-token' },
        response
      );
      expect(track).toHaveBeenCalledExactlyOnceWith(
        'checkout_payment_started',
        {
          payment_flow_id: flow,
          point_id: 7,
          order_id: 240,
          payment_method: method,
        }
      );
    }
  );

  it.each([
    [{ ...create, typePay: 'cash' }, created(240, 'cash')],
    [{ ...create, typePay: 'sbp' }, { st: false }],
    [{ ...create, typePay: 'online', order_id: 240 }, { st: true }, true],
    [
      { ...create, typePay: 'sbp', point_id: 0 },
      { st: true, order_id: 240 },
      true,
    ],
    [
      {
        type: 'confirm_paid_order' as const,
        token: 'test-token',
        payment_flow_id: flow,
        point_id: 7,
        order_id: 240,
      },
      { st: true, status: 'confirmed' },
    ],
    [retry, { st: true, status: 'processing' }],
    [retry, { st: true, status: 'succeeded' }],
    [retry, { st: true, status: 'pending' }, true],
  ])(
    'не отправляет старт для %j при ответе %j',
    async (request, response, malformed = false) => {
      expect(await send(request, response, malformed)).not.toHaveBeenCalled();
    }
  );

  it('при поздней загрузке трекера записывает каждый старт один раз для своей попытки и заказа', async () => {
    const script = new EventTarget();
    vi.stubGlobal('document', { cookie: '', querySelector: () => script });
    const track = required(window.umami).track;
    delete window.umami;
    const card = { ...create, typePay: 'online' };
    const order = created(240, 'online');
    await send(card, order);
    await send(card, order);
    expect(track).not.toHaveBeenCalled();
    window.umami = { track };
    script.dispatchEvent(new Event('load'));
    await send(card, order);
    expect(track).toHaveBeenCalledTimes(1);
    await send(card, created(241, 'online'));
    await send(
      { ...card, payment_flow_id: 'fcce7fe8-fb6b-473e-a63a-32f10cd6a57d' },
      order
    );
    expect(track).toHaveBeenCalledTimes(3);
  });
});

describe('доставка платёжной диагностики', () => {
  it('передаёт актуальный токен cookie для серверной привязки клиента', () => {
    vi.mocked<(name: string) => string | undefined>(
      Cookies.get
    ).mockReturnValue('current-session');
    window.localStorage.setItem('token', 'old-session');
    trackPaymentClientEvent('widget_script_failed', {
      payment_flow_id: 'payment-flow',
      point_id: 6,
      order_id: 123,
      script_host: 'yookassa.ru',
      script_path: '/checkout-widget/v1/checkout-widget.js',
      duration_ms: 12000,
      reason: 'script_error',
      outcome: 'error',
    });
    expect(vi.mocked(axios.post).mock.calls[0][0]).toMatch(/\/cart$/);
    expect(sentPayload()).toMatchObject({
      type: 'payment_event',
      token: 'current-session',
      payment_flow_id: 'payment-flow',
      client_stage: 'widget_script_failed',
      point_id: '6',
      order_id: '123',
      script_host: 'yookassa.ru',
      script_path: '/checkout-widget/v1/checkout-widget.js',
      duration_ms: '12000',
      online: 'true',
      effective_type: '4g',
      path: '/togliatti/cart',
      city_id: 'togliatti',
    });
  });

  it('передаёт тип устройства', () => {
    Object.assign(window.navigator, {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1',
    });
    trackPaymentClientEvent('checkout_started', {
      payment_flow_id: 'payment-flow',
    });
    expect(sentPayload().device_type).toBe('mobile');
  });

  it('событие перед уходом на страницу оплаты отправляет через sendBeacon, а без него — обычным запросом', async () => {
    const sendBeacon = vi.fn<typeof navigator.sendBeacon>(() => true);
    window.navigator.sendBeacon = sendBeacon;
    trackPaymentClientEvent(
      'payment_redirect_started',
      { payment_flow_id: 'payment-flow', payment_method: 'sbp' },
      { beacon: true }
    );
    expect(axios.post).not.toHaveBeenCalled();
    expect(sendBeacon.mock.calls[0][0]).toMatch(/\/cart$/);
    const sentBlob = sendBeacon.mock.calls[0][1];
    if (!(sentBlob instanceof Blob))
      throw new Error('В sendBeacon ожидался Blob');
    const sent = Object.fromEntries(new URLSearchParams(await sentBlob.text()));
    expect(sent).toMatchObject({
      type: 'payment_event',
      client_stage: 'payment_redirect_started',
      payment_method: 'sbp',
    });

    // Браузер отказал в beacon — событие уходит обычным запросом.
    sendBeacon.mockReturnValue(false);
    trackPaymentClientEvent(
      'payment_redirect_started',
      { payment_flow_id: 'payment-flow' },
      { beacon: true }
    );
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('использует localStorage, если cookie отсутствует', () => {
    window.localStorage.setItem('token', 'stored-session');
    trackPaymentClientEvent('widget_rendered');
    expect(sentPayload().token).toBe('stored-session');
  });

  it('оставляет гостевое событие без токена', () => {
    trackPaymentClientEvent('widget_script_started');
    expect(sentPayload()).not.toHaveProperty('token');
    expect(sentPayload().client_stage).toBe('widget_script_started');
  });

  it.each([
    ['/samara/cart', 'samara'],
    ['/togliatti/cart', 'togliatti'],
    ['/samara/only_pay_page', 'samara'],
    ['/togliatti/only_pay_page', 'togliatti'],
  ])('привязывает событие к городу канонического маршрута %s', (path, city) => {
    window.location.pathname = path;
    trackPaymentClientEvent('widget_script_started');
    expect(sentPayload().city_id).toBe(city);
  });

  it.each(['/', '/feedback/stars/private', '/unknown/cart'])(
    'не выдумывает город маршрута %s',
    (path) => {
      window.location.pathname = path;
      trackPaymentClientEvent('widget_script_started');
      expect(sentPayload()).not.toHaveProperty('city_id');
    }
  );

  it.each([1, 2, 'samara', 'togliatti'])(
    'сохраняет допустимый город события %s',
    (city) => {
      trackPaymentClientEvent('widget_script_started', { city_id: city });
      expect(sentPayload().city_id).toBe(String(city));
    }
  );

  it.each([0, -1, 1.5, 'unknown', {}, '2?token=private'])(
    'игнорирует недопустимый город события %s',
    (city) => {
      const malformedEvent: Record<string, unknown> = { city_id: city };
      trackPaymentClientEvent('widget_script_started', malformedEvent);
      expect(sentPayload().city_id).toBe('togliatti');
      expect(JSON.stringify(sentPayload())).not.toContain('private');
    }
  );

  it('недоступные cookie и storage не ломают оформление', () => {
    vi.mocked<(name: string) => string | undefined>(
      Cookies.get
    ).mockImplementation(() => {
      throw new Error('cookie blocked');
    });
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('storage blocked');
      },
    });
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new Error('storage blocked');
      },
    });
    expect(() => trackPaymentClientEvent('widget_script_failed')).not.toThrow();
    expect(sentPayload()).not.toHaveProperty('token');
  });

  it('ограничивает коды провайдера и не отправляет платёжные секреты', () => {
    const privateDetails = {
      provider_error_code: 'invalid_token',
      confirmation_token: 'private-payment-token',
      error: { message: 'private-error' },
      script_host: 'unknown.example',
      script_path: '/checkout.js?token=private',
    };
    trackPaymentClientEvent('widget_error', privateDetails);
    expect(sentPayload().provider_error_code).toBe('invalid_token');
    expect(sentPayload()).not.toHaveProperty('script_host');
    expect(sentPayload()).not.toHaveProperty('script_path');
    expect(vi.mocked(axios.post).mock.calls[0][1]).not.toContain('private');
    trackPaymentClientEvent('widget_error', {
      provider_error_code: 'raw-private-error',
    });
    expect(sentPayload().provider_error_code).toBe('unknown');
  });

  it('передаёт только известный способ подтверждения платежа', () => {
    trackPaymentClientEvent('hosted_payment_selected', {
      payment_confirmation: 'redirect' as const,
    });
    expect(sentPayload().payment_confirmation).toBe('redirect');
    trackPaymentClientEvent('checkout_started', {
      payment_confirmation: 'private-error',
    });
    expect(sentPayload()).not.toHaveProperty('payment_confirmation');
  });

  it('ошибка доставки не создаёт необработанное отклонение', async () => {
    vi.mocked(axios.post).mockRejectedValue(new Error('network unavailable'));
    expect(() => trackPaymentClientEvent('widget_error')).not.toThrow();
    await Promise.resolve();
  });

  it('синхронный сбой браузера или транспорта не ломает оплату', () => {
    vi.mocked(axios.post).mockImplementation(() => {
      throw new Error('transport unavailable');
    });
    expect(() =>
      trackPaymentClientEvent('widget_script_started')
    ).not.toThrow();
    Object.defineProperty(window, 'navigator', {
      get() {
        throw new Error('browser context blocked');
      },
    });
    expect(() => trackPaymentClientEvent('widget_script_failed')).not.toThrow();
  });

  it('на сервере не отправляет браузерную диагностику', () => {
    vi.stubGlobal('window', undefined);
    trackPaymentClientEvent('widget_script_started');
    expect(axios.post).not.toHaveBeenCalled();
  });
});
