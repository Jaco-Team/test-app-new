import { required } from '../shared/required';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/site/shared/api/client', () => ({ api }));
vi.mock('@/site/entities/session', () => ({
  useCitiesStore: { getState: () => ({ thisCity: null }) },
}));

const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function storage(values = new Map()) {
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    copy: () => storage(new Map(values)),
  };
}
const reload = async (type = 'reload') => {
  vi.resetModules();
  Object.assign(window, {
    performance: { getEntriesByType: () => [{ type }] },
  });
  return import('@/site/shared/lib/checkoutIdentity');
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubGlobal('window', {
    localStorage: storage(),
    sessionStorage: storage(),
    crypto: globalThis.crypto,
    umami: { track: vi.fn() },
    ym: vi.fn(),
    setTimeout: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('передаёт один checkout_id в Умами и на сервер от открытия формы до подтверждения оплаты', async () => {
  const { trackCheckoutStep } =
    await import('@/site/shared/analytics/checkoutSteps');
  const { checkoutIdFor, bindCheckoutToOrder } =
    await import('@/site/shared/lib/checkoutIdentity');
  const context = { token: 'private-test-token', city: 'samara' };
  await trackCheckoutStep('opened', context);
  const first = checkoutIdFor('samara');
  expect(first).toMatch(uuid);
  expect(window.umami?.track).toHaveBeenCalledExactlyOnceWith(
    'checkout_opened',
    { checkout_id: first }
  );
  await trackCheckoutStep('submitted', context);
  expect(api.mock.calls.map(([, request]) => request.data)).toEqual([
    `step=opened|checkout_id=${first}`,
    `step=submitted|checkout_id=${first}`,
  ]);
  bindCheckoutToOrder(first, 7, 42);
  const second = checkoutIdFor('samara');
  expect(second).not.toBe(first);
  bindCheckoutToOrder(second, 9, 42);
  const afterBank = await reload('navigate');
  expect(afterBank.orderCheckoutData(9, 42)).toEqual({ checkout_id: second });
  expect(afterBank.orderCheckoutData(3, 42)).toEqual({});
  const { trackPurchase, buildPurchasePayload } =
    await import('@/site/shared/analytics/metrika');
  const purchase = buildPurchasePayload({
    order: { point_id: 7, order_id: 42, sum_order: 599 },
  });
  trackPurchase(purchase);
  expect(window.umami?.track).toHaveBeenLastCalledWith('purchase', {
    checkout_id: first,
    point_id: 7,
    order_id: '42',
    id: '42',
    revenue: 599,
  });
  expect(purchase.goalParams).not.toHaveProperty('checkout_id');
  expect(vi.mocked(required(window.ym)).mock.calls[0][3]).not.toHaveProperty(
    'checkout_id'
  );
});

it('сохраняет ID после перезагрузки, но разделяет открытые вкладки, города и новые корзины', async () => {
  const firstTab = await reload('navigate');
  const first = firstTab.checkoutIdFor('samara');
  const refreshed = await reload();
  expect(refreshed.checkoutIdFor('samara')).toBe(first);
  window.sessionStorage = window.sessionStorage.copy();
  const otherTab = await reload('navigate');
  const duplicate = otherTab.checkoutIdFor('samara');
  expect(duplicate).not.toBe(first);
  const city = otherTab.checkoutIdFor('togliatti');
  expect(city).not.toBe(duplicate);
  otherTab.bindCheckoutToOrder(duplicate, 5, 82);
  expect(otherTab.checkoutIdFor('togliatti')).toBe(city);
  otherTab.clearCheckoutId();
  expect(otherTab.checkoutIdFor('togliatti')).not.toBe(city);
});

it('не зависит от трекера, Web Crypto и хранилищ и отбрасывает неподходящую связь', async () => {
  vi.stubGlobal('window', {
    get crypto() {
      throw new Error('crypto');
    },
    get localStorage() {
      throw new Error('localStorage');
    },
    get sessionStorage() {
      throw new Error('sessionStorage');
    },
  });
  const { checkoutIdFor, bindCheckoutToOrder, orderCheckoutData } =
    await reload();
  const { trackCheckoutStep } =
    await import('@/site/shared/analytics/checkoutSteps');
  await trackCheckoutStep('opened', { city: 'samara' });
  const id = checkoutIdFor('samara');
  expect(id).toMatch(uuid);
  expect(api.mock.calls[0][1].data).toBe(`step=opened|checkout_id=${id}`);
  bindCheckoutToOrder(id, 0, 5);
  bindCheckoutToOrder('bad', 1, 5);
  expect(orderCheckoutData(1, 5)).toEqual({});
  expect(checkoutIdFor('samara')).toBe(id);
  bindCheckoutToOrder(id, 1, 5);
  expect(orderCheckoutData(1, 5)).toEqual({ checkout_id: id });
});

it('через сутки не использует старые метки', async () => {
  vi.useFakeTimers();
  const { checkoutIdFor, bindCheckoutToOrder, orderCheckoutData } =
    await reload();
  bindCheckoutToOrder(checkoutIdFor('samara'), 5, 26);
  const active = checkoutIdFor('samara');
  vi.advanceTimersByTime(24 * 60 * 60 * 1000);
  expect(orderCheckoutData(5, 26)).toEqual({});
  expect(checkoutIdFor('samara')).not.toBe(active);
});
