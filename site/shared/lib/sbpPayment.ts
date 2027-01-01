import {
  getLocalStorageJson,
  getSessionStorageItem,
  getSessionStorageJson,
  removeLocalStorageItem,
  removeSessionStorageItem,
  setSessionStorageItem,
} from '@/site/shared/lib/browserStorage';

const STORAGE_KEY = 'jaco_pending_sbp_order';
const MAX_AGE_MS = 15 * 60 * 1000;

export { isSbpEnabled } from '@/storefront/shared/lib/sbpEnabled';

// Не затрагиваем маркер уже созданного заказа при проверке перед переходом в банк.
export function canRestoreSbpPayment() {
  const key = 'jaco_sbp_storage_probe';
  const value = String(Date.now());
  if (!setSessionStorageItem(key, value)) return false;
  const readable = getSessionStorageItem(key) === value;
  removeSessionStorageItem(key);
  return readable;
}

export { paymentConfirmationUrl as sbpConfirmationUrl } from './paymentConfirmationUrl';

export function savePendingSbpOrder(order: {
  orderId?: string | number;
  pointId?: string | number;
  city?: string;
}) {
  const pending = {
    orderId: Number(order?.orderId),
    pointId: Number(order?.pointId),
    city: String(order?.city || ''),
    createdAt: Date.now(),
  };
  if (!isCurrent(pending)) return null;
  removeLocalStorageItem(STORAGE_KEY);
  setSessionStorageItem(STORAGE_KEY, JSON.stringify(pending));
  return pending;
}

interface PendingSbpOrder {
  orderId: number;
  pointId: number;
  city: string;
  createdAt: number;
}

function isCurrent(
  pending: PendingSbpOrder | null | undefined
): pending is PendingSbpOrder {
  if (!pending || !Number.isFinite(pending.createdAt)) return false;
  const age = Date.now() - pending.createdAt;
  return (
    Number.isSafeInteger(pending.orderId) &&
    pending.orderId > 0 &&
    Number.isSafeInteger(pending.pointId) &&
    pending.pointId > 0 &&
    ['samara', 'togliatti'].includes(pending.city) &&
    age >= 0 &&
    age <= MAX_AGE_MS
  );
}

export function getPendingSbpOrder() {
  // В старом формате заказ хранился сразу для всех вкладок.
  const current = getSessionStorageJson<PendingSbpOrder>(STORAGE_KEY);
  const pending = isCurrent(current)
    ? current
    : getLocalStorageJson<PendingSbpOrder>(STORAGE_KEY);
  if (!isCurrent(pending)) {
    removeLocalStorageItem(STORAGE_KEY);
    removeSessionStorageItem(STORAGE_KEY);
    return null;
  }
  // Старые записи переносятся без платёжного токена, состава и адреса.
  const safe = {
    orderId: pending.orderId,
    pointId: pending.pointId,
    city: pending.city,
    createdAt: pending.createdAt,
  };
  removeLocalStorageItem(STORAGE_KEY);
  setSessionStorageItem(STORAGE_KEY, JSON.stringify(safe));
  return safe;
}

export function clearPendingSbpOrder() {
  removeLocalStorageItem(STORAGE_KEY);
  removeSessionStorageItem(STORAGE_KEY);
}
