import {
  getLocalStorageJson,
  getSessionStorageJson,
  removeSessionStorageItem,
  setLocalStorageItem,
  setSessionStorageItem,
} from './browserStorage';

const ACTIVE_KEY = 'jaco_active_checkout';
const ORDERS_KEY = 'jaco_checkout_orders';
const MAX_AGE = 24 * 60 * 60 * 1000;
const UUID =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
type Checkout = { id: string; at: number };
let active: (Checkout & { city: string }) | null | undefined;
let orders: (Checkout & { key: string })[] = [];

function newId() {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  } catch {}
  // Только метка аналитики, без участия в авторизации или проведении платежа.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (digit) => {
    const n = Math.floor(Math.random() * 16);
    return (digit === 'x' ? n : (n & 3) | 8).toString(16);
  });
}

function valid(entry: Checkout | null | undefined): entry is Checkout {
  return (
    typeof entry?.id === 'string' &&
    UUID.test(entry.id) &&
    Number.isFinite(entry.at) &&
    entry.at <= Date.now() &&
    Date.now() - entry.at < MAX_AGE
  );
}

export function checkoutIdFor(city: string) {
  if (typeof window === 'undefined' || !city) return '';
  if (active === undefined) {
    // Новая вкладка может получить копию sessionStorage родительской вкладки.
    try {
      if (
        (
          window.performance?.getEntriesByType(
            'navigation'
          )[0] as PerformanceNavigationTiming
        )?.type === 'reload'
      ) {
        active = getSessionStorageJson(ACTIVE_KEY);
      }
    } catch {}
  }
  if (!valid(active) || active.city !== city) {
    active = { city, id: newId(), at: Date.now() };
    setSessionStorageItem(ACTIVE_KEY, JSON.stringify(active));
  }
  return active.id;
}

export function clearCheckoutId() {
  active = null;
  removeSessionStorageItem(ACTIVE_KEY);
}

function orderKey(point: string | number, order: string | number) {
  return [point, order].every(
    (n) => Number.isSafeInteger(Number(n)) && Number(n) > 0
  )
    ? `${Number(point)}:${Number(order)}`
    : '';
}

function recentOrders() {
  const saved = getLocalStorageJson<typeof orders>(ORDERS_KEY);
  return [...orders, ...(Array.isArray(saved) ? saved : [])]
    .filter(
      (entry) =>
        valid(entry) &&
        typeof entry.key === 'string' &&
        /^\d+:\d+$/.test(entry.key)
    )
    .map(({ key, id, at }) => ({ key, id, at }));
}

// Возврат из банка может произойти после перезагрузки и открытия другой корзины.
export function bindCheckoutToOrder(
  id: string,
  point: string | number,
  order: string | number
) {
  const key = orderKey(point, order);
  if (!key || typeof id !== 'string' || !UUID.test(id)) return;
  const byOrder = new Map(recentOrders().map((entry) => [entry.key, entry]));
  byOrder.set(key, { key, id, at: Date.now() });
  orders = Array.from(byOrder.values())
    .sort((a, b) => b.at - a.at)
    .slice(0, 20);
  setLocalStorageItem(ORDERS_KEY, JSON.stringify(orders));
  if (active?.id === id) clearCheckoutId();
}

export function orderCheckoutData(
  point: string | number,
  order: string | number
) {
  const key = orderKey(point, order);
  const entry = key && recentOrders().find((item) => item.key === key);
  return entry ? { checkout_id: entry.id } : {};
}
