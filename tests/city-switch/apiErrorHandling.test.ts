import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiErrorContext } from '../../site/shared/monitoring/apiErrorContext';
import {
  createOrderHistoryActions,
  isOrderActiveForPolling,
  shouldPollOrderHistory,
} from '../../site/shared/lib/orderHistory';

const mocks = vi.hoisted(() => {
  const scope = {
    setTag: vi.fn(),
    setLevel: vi.fn(),
    setContext: vi.fn(),
    setExtra: vi.fn(),
    setFingerprint: vi.fn(),
  };
  return { post: vi.fn(), scope, capture: vi.fn(), breadcrumb: vi.fn() };
});
vi.mock('axios', () => ({ default: { post: mocks.post } }));
vi.mock('@sentry/nextjs', () => ({
  withScope: (cb: (scope: typeof mocks.scope) => void) => cb(mocks.scope),
  captureException: mocks.capture,
  addBreadcrumb: mocks.breadcrumb,
}));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  emitInternetIssue: vi.fn(),
  getClientNetworkContext: () => ({ online: true }),
  isCustomSentryMonitoringEnabled: () => true,
}));
import { api } from '../../site/shared/api/client';

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ошибки API при оформлении и чтении данных', () => {
  it.each([false, true])(
    'не повторяет создание заказа после таймаута даже с forceRetry=%s',
    async (forceRetry) => {
      const error = Object.assign(new Error('timeout'), {
        code: 'ECONNABORTED',
      });
      mocks.post.mockRejectedValue(error);
      await api('cart', {
        type: 'create_order_pre',
        city_id: 'samara',
        typeOrder: 1,
        typePay: 'cash',
        dateTimeOrder: '{}',
        comment: '',
        sdacha: 0,
        promoName: '',
        free_drive: 0,
        ytoken: '',
        rtoken: 0,
        cart: 'synthetic-cart',
        token: 'private-token',
        __forceRetry: forceRetry,
      });
      expect(mocks.post).toHaveBeenCalledTimes(1);
      expect(mocks.scope.setTag).toHaveBeenCalledWith(
        'api_action',
        'create_order_pre'
      );
      expect(mocks.scope.setTag).toHaveBeenCalledWith(
        'failure_type',
        'timeout'
      );
      expect(mocks.scope.setExtra).toHaveBeenCalledWith(
        'attemptMeta',
        expect.objectContaining({
          attempt: 1,
          canRetry: false,
          timeoutMs: 40000,
          durationMs: expect.any(Number),
        })
      );
      expect(JSON.stringify(mocks.scope.setExtra.mock.calls)).not.toContain(
        'private-token'
      );
      expect(JSON.stringify(mocks.scope.setExtra.mock.calls)).not.toContain(
        'synthetic-cart'
      );
    }
  );
  it.each([
    ['auth', { type: 'check_profile', number: '0', cod: '0000' }],
    ['auth', { type: 'checkAuthYandex', code: 'test' }],
    ['auth', { type: 'site_login', number: '0', pwd: 'test' }],
    ['profile', { type: 'del_my_addr', token: 't', city_id: 1, addr_id: 2 }],
    [
      'zakazy',
      {
        type: 'close_order',
        user_id: 't',
        order_id: 1,
        point_id: 2,
        ans: 'test',
      },
    ],
  ] as const)(
    'не повторяет команду %s %o даже с forceRetry',
    async (module, data) => {
      vi.useFakeTimers();
      mocks.post.mockRejectedValue(
        Object.assign(new Error('timeout'), { code: 'ECONNABORTED' })
      );
      const response = api(module, { ...data, __forceRetry: true });
      await vi.advanceTimersByTimeAsync(1000);
      expect(await response).toMatchObject({ transport_error: true });
      expect(mocks.post).toHaveBeenCalledTimes(1);
    }
  );

  it('повторяет безопасное чтение после временного сбоя без ложной ошибки Sentry при восстановлении', async () => {
    vi.useFakeTimers();
    mocks.post
      .mockRejectedValueOnce(
        Object.assign(new Error('network'), { code: 'ERR_NETWORK' })
      )
      .mockResolvedValueOnce({ data: { points: [] } });
    const result = api('cart', { type: 'get_point_list', city_id: 'samara' });
    await vi.advanceTimersByTimeAsync(300);
    expect(await result).toEqual({ points: [] });
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.capture).not.toHaveBeenCalled();
  });
  it('не повторяет 422 и связывает ошибку с серверным request ID', async () => {
    mocks.post.mockRejectedValue(
      Object.assign(new Error('invalid'), {
        code: 'ERR_BAD_REQUEST',
        response: { status: 422, headers: { 'x-request-id': 'request-123' } },
      })
    );
    await api('home', {
      type: 'get_page_info',
      page: 'menu',
      city_id: 'samara',
    });
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.scope.setExtra).toHaveBeenCalledWith(
      'backend_request_id',
      'request-123'
    );
    expect(mocks.scope.setFingerprint).toHaveBeenCalledWith([
      'api-request-failed',
      'api',
      'home',
      'get_page_info',
      '422',
    ]);
  });
  it('не отправляет управляемую отмену как ошибку сервиса', async () => {
    mocks.post.mockRejectedValue(
      Object.assign(new Error('cancelled'), { code: 'ERR_CANCELED' })
    );
    await api('cart', { type: 'get_point_list', city_id: 'samara' });
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.capture).not.toHaveBeenCalled();
  });
  it('отделяет фоновые счётчики и не принимает произвольные заголовки в диагностику', () => {
    const context = apiErrorContext({
      module: 'zakazy',
      source: 'api',
      requestMeta: { type: 'get_my_count_orders_promos' },
      error: {
        code: 'ERR_NETWORK',
        response: { headers: { 'x-request-id': 'bad\nvalue' } },
      },
    });
    expect(context.level).toBe('warning');
    expect(context.requestId).toBeNull();
  });
  it('понижает сетевые сбои рекомендаций до warning и пропускает обрывы уснувших фоновых вкладок', () => {
    const visibleTimeout = apiErrorContext({
      module: 'profile',
      source: 'api',
      requestMeta: { type: 'save_user_actions_rec', background: true },
      attemptMeta: {
        timeoutMs: 4500,
        durationMs: 4520,
        visibilityState: 'visible',
      },
      error: { code: 'ECONNABORTED' },
    });
    expect(visibleTimeout.skip).toBe(false);
    expect(visibleTimeout.level).toBe('warning');

    const hiddenDrop = apiErrorContext({
      module: 'profile',
      source: 'api',
      requestMeta: { type: 'save_user_actions_rec', background: true },
      attemptMeta: {
        timeoutMs: 4500,
        durationMs: 1200,
        visibilityState: 'hidden',
      },
      error: { code: 'ERR_NETWORK' },
    });
    expect(hiddenDrop.skip).toBe(true);

    const suspendedTimerDrop = apiErrorContext({
      module: 'zakazy',
      source: 'api',
      requestMeta: { type: 'get_my_orders_new_', background: true },
      attemptMeta: {
        timeoutMs: 8000,
        durationMs: 45000,
        visibilityState: 'visible',
      },
      error: { code: 'ECONNABORTED' },
    });
    expect(suspendedTimerDrop.skip).toBe(true);

    const serverError = apiErrorContext({
      module: 'profile',
      source: 'api',
      requestMeta: { type: 'save_user_actions_rec', background: true },
      error: { response: { status: 500 } },
    });
    expect(serverError.skip).toBe(false);
    expect(serverError.level).toBe('error');
  });
});

describe('фоновый опрос истории заказов', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('опрашивает только активные неотменённые заказы или состояние ошибки', () => {
    expect(isOrderActiveForPolling({ status_order_: 1, is_delete: 0 })).toBe(
      true
    );
    expect(isOrderActiveForPolling({ status_order_: 5, is_delete: '0' })).toBe(
      true
    );
    expect(isOrderActiveForPolling({ status_order_: 6, is_delete: 0 })).toBe(
      false
    );
    expect(isOrderActiveForPolling({ status_order_: 2, is_delete: 1 })).toBe(
      false
    );

    expect(
      shouldPollOrderHistory([{ status_order_: 6, is_delete: 0 }], 'ready')
    ).toBe(false);
    expect(
      shouldPollOrderHistory([{ status_order_: 3, is_delete: 0 }], 'ready')
    ).toBe(true);
    expect(shouldPollOrderHistory([], 'error')).toBe(true);
    expect(shouldPollOrderHistory([], 'loading')).toBe(false);
  });

  it('пропускает фоновый тик в скрытой вкладке и сохраняет уже загруженный список при сбое фона', async () => {
    type History = Parameters<typeof createOrderHistoryActions>[0];
    const request = vi.fn<History['request']>();
    let state: ReturnType<History['get']> = {
      orderList: [],
      orderListState: 'idle',
      orderListError: '',
    };
    const actions = createOrderHistoryActions({
      set: (patch) => {
        state = { ...state, ...patch };
      },
      get: () => state,
      request,
      getToken: () => 'tok-1',
      getCity: () => 'samara',
    });

    vi.stubGlobal('document', { visibilityState: 'hidden' });
    await expect(
      actions.getOrderList('zakazy', 'samara', 'tok-1', { background: true })
    ).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();

    vi.stubGlobal('document', { visibilityState: 'visible' });
    request.mockResolvedValueOnce({
      st: true,
      order_list: [{ order_id: 10, status_order_: 2, is_delete: 0 }],
    });
    await expect(
      actions.getOrderList('zakazy', 'samara', 'tok-1')
    ).resolves.toBe(true);
    expect(state.orderList).toHaveLength(1);

    const failure = { st: false, transport_error: true };
    request.mockResolvedValueOnce(failure);
    await expect(
      actions.getOrderList('zakazy', 'samara', 'tok-1', {
        force: true,
        background: true,
      })
    ).resolves.toBe(false);
    expect(request.mock.calls.at(-1)?.[1]).toMatchObject({
      __background: true,
    });
    expect(state.orderListState).toBe('ready');
    expect(state.orderList).toHaveLength(1);
  });
});

it('не отправляет показы и действия тестового пользователя в API', async () => {
  vi.stubEnv('NEXT_PUBLIC_SITE_ISOLATED', 'true');
  try {
    await api('profile', {
      type: 'save_user_actions',
      user_id: 5,
      city_id: 1,
      user_token: '',
      event: 'visit',
      data: '',
    });
    expect(
      await api('profile', {
        type: 'save_user_actions_rec',
        action: 'get',
        platform: 'site',
        user_id: 5,
        city_id: 1,
        surface: 'cart_upsell',
        point_id: 1,
        item_id: 5,
        limit: 3,
        cart: '[]',
      })
    ).toMatchObject({ recommendations: [] });
    expect(mocks.post).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});

it('не повторяет запрос при повреждённом подтверждении и не выдаёт его за оплату', async () => {
  mocks.post.mockResolvedValue({
    data: { st: true, status: ['confirmed'], detail: 'private-test-field' },
  });
  const result = await api('cart', {
    type: 'confirm_paid_order',
    order_id: 1,
    point_id: 7,
    token: 'test',
  });
  expect(result).toMatchObject({
    st: false,
    error_code: 'invalid_response',
    transport_error: true,
  });
  expect(JSON.stringify(result)).not.toContain('private-test-field');
  expect(
    mocks.post.mock.calls.filter(
      ([, body]) =>
        new URLSearchParams(String(body)).get('type') === 'confirm_paid_order'
    )
  ).toHaveLength(1);
});
