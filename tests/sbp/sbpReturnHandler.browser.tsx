import type { ApiRequest } from '@/site/shared/api/client';
import type { GetServerSidePropsContext } from 'next';
import { act, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  router: {} as Partial<
    Pick<
      import('next/router').NextRouter,
      'query' | 'asPath' | 'isReady' | 'replace' | 'push'
    >
  >,
  listeners: new Set<() => void>(),
  state: 'confirmed',
  request: vi.fn<(module: string, data: ApiRequest) => Promise<unknown>>(),
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/router', () => ({
  useRouter: () =>
    useSyncExternalStore(
      (listener) => {
        fixture.listeners.add(listener);
        return () => fixture.listeners.delete(listener);
      },
      () => fixture.router
    ),
}));
vi.mock('@/site/shared/api/client', () => ({
  api: fixture.request,
  apiAddress: vi.fn(),
  beginPaymentFlow: vi.fn(),
  endPaymentFlow: vi.fn(),
  getPaymentFlowId: vi.fn(),
  trackPaymentClientEvent: vi.fn(),
}));
vi.mock('js-cookie', () => ({
  default: { get: vi.fn(), set: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/site/shared/analytics/createMetrikaTracker', () => ({
  default: vi.fn(() => vi.fn()),
}));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  reachGoalMain: vi.fn(),
  buildPurchasePayload: vi.fn((value) => value),
  trackPurchase: vi.fn(),
  setUserIdAll: vi.fn(),
}));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  getClientNetworkContext: vi.fn(),
  waitForYMapsReady: vi.fn(),
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original()),
  persist: (initializer: unknown) => initializer,
}));
// В браузере Vitest 5 оборачивает CommonJS-модуль next/dynamic в default.
vi.mock('next/dynamic', () => ({
  __esModule: true,
  default: () => () => null,
}));
vi.mock('@/site/widgets/footer/ui/Footer', () => ({ default: () => null }));
vi.mock('@/storefront/shared/ui/Font', () => ({ roboto: { variable: '' } }));

import SbpReturnHandler from '../../site/widgets/cart/ui/sbpReturnHandler';
import Zakazy, { getServerSideProps } from '../../pages/[city]/zakazy';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { trackPurchase } from '@/site/shared/analytics/metrika';
import { trackPaymentClientEvent } from '@/site/shared/api/client';

let root: ReturnType<typeof createRoot>;
let host: HTMLDivElement;
function route(path: string) {
  const url = new URL(path, 'http://localhost');
  const query: Record<string, string | string[]> = {};
  for (const key of url.searchParams.keys()) {
    const values = url.searchParams.getAll(key);
    query[key] = values.length > 1 ? values : values[0];
  }
  fixture.router = {
    isReady: true,
    asPath: path,
    query,
    replace: fixture.replace,
    push: fixture.push,
  };
  fixture.listeners.forEach((listener) => listener());
}
function render(city = 'samara', withPage = false) {
  return act(async () =>
    root.render(
      <>
        {withPage && (
          <Zakazy
            data1={{
              city,
              cities: [],
              page: {},
              all_items: [],
              free_items: [],
              need_dop: {},
              links: {},
            }}
          />
        )}
        <SbpReturnHandler city={city} />
      </>
    )
  );
}
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  useHeaderStoreNew.setState({ token: 'browser-test-owner' });
  useCitiesStore.setState({ thisCity: 'samara' });
  useCartStore.getState().resetPaidConfirmation();
  useCartStore.setState({
    items: [{ item_id: 999, count: 1 }],
    allItems: [],
    checkNewOrder: null,
    openConfirmForm: false,
    pendingSbpOrder: null,
  });
  useProfileStore.getState().clearOrderList();
  fixture.state = 'confirmed';
  fixture.request.mockImplementation(async (_module, data) => {
    if (data.type === 'confirm_paid_order')
      return fixture.state === 'error'
        ? { st: false, text: 'unavailable' }
        : { st: true, status: fixture.state };
    if (data.type === 'get_my_orders_new_')
      return { order_list: [{ order_id: 180351 }] };
    if (data.type === 'get_my_count_orders_promos')
      return { count_orders: 1, count_promo: 0 };
    return { st: true };
  });
  fixture.replace.mockImplementation(async (path) => {
    route(path);
    return true;
  });
  route('/samara/zakazy?sbp_return=1&point_id=8&order_id=180351');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useCartStore.getState().resetPaidConfirmation();
});

describe.each([375, 768, 1440])('старые платежи на ширине %s', (width) => {
  it.each(['confirmed', 'canceled'])(
    'ссылка СБП без номера восстанавливает только сохранённый заказ при статусе %s',
    async (status) => {
      await page.viewport(width, 900);
      fixture.state = status;
      const saved = {
        pointId: 5,
        orderId: 321,
        city: 'samara',
        createdAt: Date.now(),
      };
      localStorage.setItem(
        'jaco_pending_sbp_order',
        JSON.stringify({ ...saved, retryToken: 'unused' })
      );
      route('/samara/zakazy?sbp_return=1&utm_source=bank#details');
      await render();
      await flush();
      const cartCalls = fixture.request.mock.calls.filter(
        ([module]) => module === 'cart'
      );
      expect(cartCalls).toEqual([
        [
          'cart',
          expect.objectContaining({
            type: 'confirm_paid_order',
            order_id: 321,
            point_id: 5,
            token: 'browser-test-owner',
          }),
        ],
      ]);
      expect(useCartStore.getState().paidConfirmationState).toBe(status);
      expect(useCartStore.getState().items).toEqual([
        { item_id: 999, count: 1 },
      ]);
      expect(trackPurchase).not.toHaveBeenCalled();
      expect(fixture.router.asPath).toBe(
        '/samara/zakazy?utm_source=bank#details'
      );
      expect(localStorage.getItem('jaco_pending_sbp_order')).toBeNull();
      const session = sessionStorage.getItem('jaco_pending_sbp_order');
      expect(session && JSON.parse(session)).toEqual(
        status === 'confirmed' ? null : saved
      );
    }
  );

  it.each(['/samara', '/samara/cart', '/samara/zakazy'])(
    'не показывает плашку на %s',
    async (path) => {
      await page.viewport(width, 900);
      useCartStore.getState().registerPaidOrder(
        {
          orderId: 607461,
          pointId: 8,
          city: 'samara',
          method: 'online',
          startedAt: Date.now() - 120000,
        },
        'browser-test-owner'
      );
      useCartStore.setState({
        paidConfirmationState: 'timeout',
        paidConfirmationMessage: 'Пока не удалось подтвердить заказ',
      });
      route(path);
      await render();
      await flush();
      expect(host.textContent).toBe('');
      expect(fixture.replace).not.toHaveBeenCalled();
      expect(
        fixture.request.mock.calls.some(
          ([, data]) => data.type === 'create_order_pre'
        )
      ).toBe(false);
    }
  );
});

it('позднее подтверждение старого заказа не переадресует открытую новую корзину', async () => {
  let finish!: (value: { st: boolean; status: string }) => void;
  useCartStore
    .getState()
    .registerPaidOrder(
      { orderId: 607461, pointId: 8, city: 'samara', method: 'online' },
      'browser-test-owner'
    );
  fixture.request.mockImplementation(async (_module, data) =>
    data.type === 'confirm_paid_order'
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : { order_list: [], count_orders: 0, count_promo: 0 }
  );
  route('/samara/zakazy');
  await render();
  await flush();
  let checking: ReturnType<
    ReturnType<typeof useCartStore.getState>['startPaidConfirmation']
  >;
  await act(async () => {
    checking = useCartStore.getState().startPaidConfirmation();
  });
  await flush();
  await act(async () => route('/samara/cart'));
  await flush();
  await act(async () => {
    finish({ st: true, status: 'confirmed' });
    await checking;
  });
  await flush();
  expect(fixture.replace).not.toHaveBeenCalled();
  expect(fixture.router.asPath).toBe('/samara/cart');
  expect(host.textContent).toBe('');
  expect(useCartStore.getState().items).toEqual([{ item_id: 999, count: 1 }]);
});

describe.each(['togliatti', 'samara'])(
  'возврат при отказе CMS в %s',
  (city) => {
    describe.each(['payment_return', 'sbp_return'])('%s', (flag) => {
      it.each([375, 768, 1440])(
        'в новой вкладке проверяет оплату после восстановления API, ширина %s',
        async (width) => {
          await page.viewport(width, 900);
          const path = `/${city}/zakazy?${flag}=1&point_id=8&order_id=180351&utm_source=bank`;
          route(path);
          const query = { city, ...fixture.router.query };
          const cmsError = { st: false, transport_error: true };
          fixture.request
            .mockResolvedValueOnce(cmsError)
            .mockResolvedValueOnce(cmsError);
          const result = await getServerSideProps({
            req: {} as GetServerSidePropsContext['req'],
            res: {
              setHeader: vi.fn(),
            } as unknown as GetServerSidePropsContext['res'],
            query,
            resolvedUrl: path,
          });
          if (!result.props) throw new Error('Потерян экран проверки заказа');
          expect(useCartStore.getState().pendingPaidOrder).toBeNull();
          expect(fixture.router.asPath).toBe(path);
          await act(async () =>
            root.render(
              <>
                <Zakazy {...result.props} />
                <SbpReturnHandler city={result.props.data1.city} />
              </>
            )
          );
          await flush();
          expect(fixture.request).toHaveBeenCalledWith(
            'cart',
            expect.objectContaining({
              type: 'confirm_paid_order',
              point_id: 8,
              order_id: 180351,
              token: 'browser-test-owner',
            })
          );
          expect(fixture.router.asPath).toBe(`/${city}/zakazy?utm_source=bank`);
          expect(trackPurchase).not.toHaveBeenCalled();
        }
      );
    });
  }
);

describe.each(['togliatti', 'samara'])('возврат СБП в городе %s', (city) => {
  it.each([375, 768, 1440])(
    'в новой вкладке проверяет точный заказ на ширине %s',
    async (width) => {
      await page.viewport(width, 900);
      useCitiesStore.setState({ thisCity: city });
      route(
        `/${city}/zakazy?utm_source=bank&sbp_return=1&point_id=8&order_id=180351#details`
      );
      await render(city);
      await flush();
      expect(fixture.request).toHaveBeenCalledWith(
        'cart',
        expect.objectContaining({
          type: 'confirm_paid_order',
          point_id: 8,
          order_id: 180351,
          token: 'browser-test-owner',
        })
      );
      expect(fixture.router.asPath).toBe(
        `/${city}/zakazy?utm_source=bank#details`
      );
      // Возврат со страницы оплаты записывается в статистику один раз.
      expect(
        vi
          .mocked(trackPaymentClientEvent)
          .mock.calls.filter(([stage]) => stage === 'payment_return_opened')
      ).toEqual([
        [
          'payment_return_opened',
          expect.objectContaining({
            payment_method: 'sbp',
            payment_confirmation: 'redirect',
            point_id: 8,
            order_id: 180351,
          }),
        ],
      ]);
      expect(useCartStore.getState().items).toEqual([
        { item_id: 999, count: 1 },
      ]);
      expect(useProfileStore.getState().orderList).toEqual([
        { order_id: 180351 },
      ]);
      expect(trackPurchase).not.toHaveBeenCalled();
      expect(host.textContent).not.toContain('Не удалось найти заказ');
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    }
  );
});

it.each([375, 768, 1440])(
  'возврат hosted-карты проверяет тот же заказ на ширине %s',
  async (width) => {
    await page.viewport(width, 900);
    route(
      '/samara/zakazy?payment_return=1&point_id=8&order_id=180351&utm_source=bank'
    );
    await render();
    await flush();
    expect(fixture.request).toHaveBeenCalledWith(
      'cart',
      expect.objectContaining({
        type: 'confirm_paid_order',
        point_id: 8,
        order_id: 180351,
        token: 'browser-test-owner',
      })
    );
    expect(
      fixture.request.mock.calls.some(
        ([, data]) => data.type === 'create_order_pre'
      )
    ).toBe(false);
    expect(useCartStore.getState().pendingPaidOrder?.method).toBe('online');
    expect(fixture.router.asPath).toBe('/samara/zakazy?utm_source=bank');
    expect(trackPurchase).not.toHaveBeenCalled();
  }
);

it('старый generic URL без контекста обновляет историю и не выбирает последний заказ', async () => {
  route('/samara/zakazy?sbp_return=1&utm_source=a%20b#details');
  await render();
  await flush();
  expect(host.textContent).toContain(
    'Актуальный статус ваших заказов указан в истории'
  );
  expect(
    fixture.request.mock.calls.some(
      ([, data]) => data.type === 'confirm_paid_order'
    )
  ).toBe(false);
  expect(useProfileStore.getState().orderList).toEqual([{ order_id: 180351 }]);
  expect(fixture.router.asPath).toBe('/samara/zakazy?utm_source=a%20b#details');
});

it('закрытие уведомления старой ссылки не скрывает новый возврат', async () => {
  route('/samara/zakazy?sbp_return=1');
  await render();
  await flush();
  await act(async () =>
    getByRole(host, 'button', { name: 'Закрыть уведомление' }).click()
  );
  expect(host.textContent).toBe('');
  await act(async () => route('/samara/zakazy?payment_return=1'));
  await flush();
  expect(host.textContent).toContain(
    'Актуальный статус ваших заказов указан в истории'
  );
  expect(fixture.router.asPath).toBe('/samara/zakazy');
  expect(
    fixture.request.mock.calls.some(
      ([, data]) => data.type === 'confirm_paid_order'
    )
  ).toBe(false);
});

it('не теряет URL возврата на настоящей странице истории до авторизации', async () => {
  useHeaderStoreNew.setState({ token: '' });
  await render('samara', true);
  await flush();
  expect(fixture.push).not.toHaveBeenCalled();
  expect(host.textContent).toContain('Войдите в аккаунт');
  expect(fixture.router.asPath).toContain('order_id=180351');
  expect(
    fixture.request.mock.calls.some(
      ([, data]) => data.type === 'confirm_paid_order'
    )
  ).toBe(false);
  await act(async () =>
    useHeaderStoreNew.setState({ token: 'browser-test-owner' })
  );
  await flush();
  expect(fixture.router.asPath).toBe('/samara/zakazy');
});

it('при отказе проверки владельца не показывает успех и сохраняет ссылку для повторной проверки', async () => {
  fixture.state = 'error';
  await render();
  await flush();
  expect(useCartStore.getState().paidConfirmationState).toBe('checking');
  expect(fixture.router.asPath).toContain('order_id=180351');
  expect(trackPurchase).not.toHaveBeenCalled();
  expect(useCartStore.getState().items).toEqual([{ item_id: 999, count: 1 }]);
});

it('повторное открытие обработанной ссылки безопасно после удаления контекста', async () => {
  await render();
  await flush();
  await act(async () => {
    useCartStore.getState().resetPaidConfirmation();
    route('/samara/zakazy?sbp_return=1&point_id=8&order_id=180351');
  });
  await flush();
  expect(useCartStore.getState().paidConfirmationState).toBe('confirmed');
  expect(trackPurchase).not.toHaveBeenCalled();
  expect(fixture.router.asPath).toBe('/samara/zakazy');
});

it('повторный возврат в той же вкладке очищает URL уже подтверждённого заказа без повторного запроса', async () => {
  await render();
  await flush();
  const calls = fixture.request.mock.calls.filter(
    ([, data]) => data.type === 'confirm_paid_order'
  ).length;
  expect(useCartStore.getState().paidConfirmationNavigate).toBe(false);
  await act(async () =>
    route('/samara/zakazy?sbp_return=1&point_id=8&order_id=180351')
  );
  await flush();
  expect(fixture.router.asPath).toBe('/samara/zakazy');
  expect(
    fixture.request.mock.calls.filter(
      ([, data]) => data.type === 'confirm_paid_order'
    )
  ).toHaveLength(calls);
  expect(trackPurchase).not.toHaveBeenCalled();
});

it('старая ссылка СБП не загружает заказ другого города в корзину', async () => {
  localStorage.setItem(
    'jaco_pending_sbp_order',
    JSON.stringify({
      pointId: 5,
      orderId: 321,
      city: 'togliatti',
      createdAt: Date.now(),
    })
  );
  route('/samara/zakazy?sbp_return=1');
  await render();
  await flush();
  expect(useCartStore.getState().pendingSbpOrder).toBeNull();
  expect(useCartStore.getState().pendingPaidOrder).toBeNull();
  expect(
    fixture.request.mock.calls.some(
      ([, data]) => data.type === 'confirm_paid_order'
    )
  ).toBe(false);
  expect(fixture.router.asPath).toBe('/samara/zakazy');
  expect(
    useCartStore.getState().restorePendingSbpOrder('togliatti')?.orderId
  ).toBe(321);
});

it('старый generic URL с контекстом другого города не зависает и не переключает заказ', async () => {
  useCartStore
    .getState()
    .registerPaidOrder(
      { orderId: 999, pointId: 2, city: 'togliatti', method: 'sbp' },
      'browser-test-owner'
    );
  route('/samara/zakazy?sbp_return=1');
  await render();
  await flush();
  expect(fixture.router.asPath).toBe('/samara/zakazy');
  expect(useCartStore.getState().pendingPaidOrder?.orderId).toBe(999);
  expect(host.textContent).toContain('Актуальный статус ваших заказов');
});

it('проверяет конфликтующую ссылку отдельно и не прерывает исходное подтверждение', async () => {
  useCartStore
    .getState()
    .registerPaidOrder(
      { orderId: 999, pointId: 8, city: 'samara', method: 'sbp' },
      'browser-test-owner'
    );
  useCartStore.setState({ paidConfirmationState: 'checking' });
  fixture.state = 'pending';
  await render();
  await flush();
  expect(useCartStore.getState().pendingPaidOrder?.orderId).toBe(999);
  expect(useCartStore.getState().paidConfirmationState).toBe('checking');
  expect(fixture.router.asPath).toContain('order_id=180351');
  fixture.state = 'confirmed';
  await act(async () =>
    getByRole(host, 'button', { name: 'Проверить ещё раз' }).click()
  );
  await flush();
  expect(useCartStore.getState().pendingPaidOrder?.orderId).toBe(999);
  expect(fixture.router.asPath).toBe('/samara/zakazy');
  expect(host.textContent).toContain('Заказ №180351 подтверждён');
  expect(trackPurchase).not.toHaveBeenCalled();
});

it('не использует локальный заказ для повреждённой ссылки', async () => {
  route(
    '/samara/zakazy?sbp_return=1&point_id=8&order_id=180351&order_id=180352'
  );
  await render();
  await flush();
  expect(
    fixture.request.mock.calls.some(
      ([, data]) => data.type === 'confirm_paid_order'
    )
  ).toBe(false);
  expect(fixture.router.asPath).toBe('/samara/zakazy');
});

it.each(['token', 'city'])(
  'поздний ответ отдельной проверки игнорируется при синхронной смене %s',
  async (changed) => {
    useCartStore
      .getState()
      .registerPaidOrder(
        { orderId: 999, pointId: 8, city: 'samara', method: 'sbp' },
        'browser-test-owner'
      );
    useCartStore.setState({ paidConfirmationState: 'checking' });
    let resolve!: (value: unknown) => void;
    fixture.request.mockImplementation((_module, data) =>
      data.type === 'confirm_paid_order'
        ? new Promise((r) => {
            resolve = r;
          })
        : Promise.resolve({ st: true })
    );
    await render();
    await act(async () => {
      if (changed === 'token')
        useHeaderStoreNew.setState({ token: 'another-owner' });
      else useCitiesStore.setState({ thisCity: 'togliatti' });
      resolve({ st: true, status: 'confirmed' });
    });
    expect(fixture.router.asPath).toContain('order_id=180351');
    expect(host.textContent).not.toContain('Заказ №180351 подтверждён');
  }
);
