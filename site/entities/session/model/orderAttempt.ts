import type { ActionRequest } from '@/site/shared/api/client';
import {
  getLocalStorageJson,
  getSessionStorageJson,
  removeLocalStorageItem,
  removeSessionStorageItem,
  setLocalStorageItem,
  setSessionStorageItem,
} from '@/site/shared/lib/browserStorage';
import { sha256Hex } from '@/site/shared/lib/requestDigest';
import type { CheckoutCart } from './cart';

type Attempt = {
  id: string;
  started: number;
  checkoutId?: string;
  cartVersion: string;
  confirmation: 'redirect' | 'embedded';
};
const fallback = new WeakMap<Window, Map<string, Attempt>>();

// Две вкладки с одним снимком корзины получат один ключ даже при одновременной отправке.
// Повторная загрузка меню и обновление идентификаторов аналитики не меняют состав.
export function orderAttempt(
  cart: CheckoutCart,
  data: ActionRequest<'create_order_pre'>,
  confirmation: Attempt['confirmation']
) {
  const identity = sha256Hex(
    JSON.stringify([
      cart.ownerKey,
      cart.city,
      cart.cartKey,
      data.typePay,
      data.typeOrder,
      data.point_id,
      data.addr,
      data.dateTimeOrder,
      data.promoName,
      data.comment,
      data.sdacha,
    ])
  );
  const key = 'jaco_order_attempt_' + identity;
  const memory =
    typeof window !== 'undefined'
      ? (fallback.get(window) ?? new Map<string, Attempt>())
      : null;
  if (memory) fallback.set(window, memory);
  const read = () =>
    getLocalStorageJson<Attempt>(key) ??
    getSessionStorageJson<Attempt>(key) ??
    memory?.get(key);
  const saved = read();
  const recovering =
    !!saved &&
    /^[a-f0-9]{64}$/.test(saved.id) &&
    /^[a-f0-9]{64}$/.test(saved.cartVersion) &&
    ['redirect', 'embedded'].includes(saved.confirmation) &&
    Number.isFinite(saved.started) &&
    Date.now() - saved.started < 86400000;
  const attempt: Attempt = recovering
    ? saved
    : {
        id: sha256Hex(
          JSON.stringify([identity, cart.cartVersion, confirmation])
        ),
        started: Date.now(),
        cartVersion: cart.cartVersion,
        confirmation,
      };
  return {
    ...attempt,
    recovering,
    mark(checkoutId: string) {
      const pending = { ...attempt, checkoutId };
      memory?.set(key, pending);
      const value = JSON.stringify(pending);
      if (!setLocalStorageItem(key, value)) setSessionStorageItem(key, value);
    },
    finish() {
      if (read()?.id !== attempt.id) return;
      removeLocalStorageItem(key);
      removeSessionStorageItem(key);
      memory?.delete(key);
    },
  };
}
