import {
  getLocalStorageItem,
  getSessionStorageItem,
  setLocalStorageItem,
  setSessionStorageItem,
} from '@/site/shared/lib/browserStorage';
import { isTrackingRestrictedPage } from '@/site/shared/routing/tracking';

const inMemory = new WeakMap<Window, Set<string>>();

// Старая версия сайта ждала callback Метрики, остальные каналы к этому моменту
// уже получили покупку. Сохраняем совместимость с обоими видами отметок.
function alreadyTracked(value: string | null) {
  if (!value) return false;
  try {
    const state = JSON.parse(value);
    return state?.status === 'sent' || state?.status === 'pending';
  } catch {
    return false;
  }
}

// У localStorage нет атомарной пары «проверить и записать». Две вкладки могут
// получить подтверждение банка одновременно. Блокируем только отметку и вызов SDK.
export async function withOrderEventLock(
  point: unknown,
  order: unknown,
  send: () => boolean
): Promise<boolean> {
  let invoked = false;
  try {
    const locks = typeof window !== 'undefined' && window.navigator?.locks;
    if (locks) {
      return await locks.request(`jaco-order:${point}:${order}`, () => {
        invoked = true;
        return send();
      });
    }
  } catch {
    // Браузер может запретить Web Locks. Саму отправку после ошибки SDK не повторяем.
    if (invoked) return false;
  }
  return send();
}

// Одна отметка до вызова любого SDK. Повторный ответ банка, перезагрузка
// или открытие уже созданного заказа не должны запускать каналы по отдельности.
export function claimOrderEvent(
  event: 'cart_confirm' | 'purchase',
  pointId: unknown,
  orderId: unknown
) {
  if (
    typeof window === 'undefined' ||
    isTrackingRestrictedPage(window.location?.pathname)
  )
    return false;
  const order = String(orderId ?? '').trim();
  if (!order) return false;
  const point = Number(pointId);
  const id =
    Number.isSafeInteger(point) && point > 0 ? `${point}:${order}` : order;
  const key =
    event === 'purchase' ? `ym_purchase_${id}` : `jaco_cart_confirm_${id}`;
  const seen = inMemory.get(window) ?? new Set<string>();
  if (
    seen.has(key) ||
    alreadyTracked(getLocalStorageItem(key)) ||
    alreadyTracked(getSessionStorageItem(key))
  )
    return false;
  if (
    event === 'purchase' &&
    getSessionStorageItem(`jaco_confirmed_purchase_${point}_${order}`)
  )
    return false;

  seen.add(key);
  inMemory.set(window, seen);
  const value = JSON.stringify({ status: 'sent', ts: Date.now() });
  if (!setLocalStorageItem(key, value)) setSessionStorageItem(key, value);
  return true;
}
