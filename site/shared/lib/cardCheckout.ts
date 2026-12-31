import { sha256Hex } from './requestDigest';
import {
  getSessionStorageJson,
  setSessionStorageItem,
  removeSessionStorageItem,
} from '@/site/shared/lib/browserStorage';

const REQUEST_KEY = 'jaco_card_checkout_request_';
type CardRequest = {
  owner: string;
  fingerprint: string;
  city: string;
  confirmation: string;
  reference?: { pointId: number; orderId: number };
};
type CheckoutState = {
  typePay?: { id?: string } | null;
  typeOrder?: string;
  items?: unknown[];
  allPrice?: number;
  orderAddr?: object | null;
  orderPic?: object | 0 | null;
  dateTimeOrder?: unknown;
  checkPromo?: unknown;
  free_drive?: number;
  summDiv?: number;
  comment?: string;
  sdacha?: number | string;
};
const requests = new Map<string, CardRequest>();
const HASH = /^[a-f0-9]{64}$/;
export const checkoutOwnerKey = (token: string) =>
  typeof token === 'string' && token ? sha256Hex(token) : '';

export function cardCheckoutFingerprint(
  state: CheckoutState,
  token: string,
  city: string
) {
  try {
    return sha256Hex(
      JSON.stringify({
        owner: checkoutOwnerKey(token),
        city,
        method: state.typePay?.id,
        typeOrder: state.typeOrder,
        items: state.items,
        amount: state.allPrice,
        address: state.orderAddr,
        pickup: state.orderPic,
        date: state.dateTimeOrder,
        promo: state.checkPromo,
        freeDrive: state.free_drive,
        delivery: state.summDiv,
        comment: state.comment,
        change: state.sdacha,
      })
    );
  } catch {
    return '';
  }
}

export function readCardCheckoutRequest(token: string) {
  const owner = checkoutOwnerKey(token);
  if (!owner) return null;
  const value =
    requests.get(owner) ||
    getSessionStorageJson<CardRequest>(REQUEST_KEY + owner);
  if (
    !value ||
    value.owner !== owner ||
    !HASH.test(value.fingerprint) ||
    !['samara', 'togliatti'].includes(value.city) ||
    !['embedded', 'redirect'].includes(value.confirmation)
  )
    return null;
  requests.set(owner, value);
  return value;
}

export function saveCardCheckoutRequest(
  token: string,
  value: Omit<CardRequest, 'owner'>,
  { requirePersistence = false } = {}
) {
  const owner = checkoutOwnerKey(token);
  if (
    !owner ||
    !HASH.test(value?.fingerprint) ||
    !['samara', 'togliatti'].includes(value?.city)
  )
    return null;
  const reference = value?.reference;
  const request = {
    owner,
    fingerprint: value.fingerprint,
    city: value.city,
    confirmation: value.confirmation === 'redirect' ? 'redirect' : 'embedded',
    ...(reference &&
    Number.isSafeInteger(reference.pointId) &&
    reference.pointId > 0 &&
    Number.isSafeInteger(reference?.orderId) &&
    reference.orderId > 0
      ? {
          reference: { pointId: reference.pointId, orderId: reference.orderId },
        }
      : {}),
  };
  const persisted = setSessionStorageItem(
    REQUEST_KEY + owner,
    JSON.stringify(request)
  );
  if (requirePersistence && !persisted) return null;
  requests.set(owner, request);
  return request;
}

export function clearCardCheckoutRequest(token: string) {
  const owner = checkoutOwnerKey(token);
  if (!owner) return;
  requests.delete(owner);
  removeSessionStorageItem(REQUEST_KEY + owner);
}

export function hostedCardConfirmationUrl(value: unknown) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (url.port && url.port !== '443') ||
      !['yookassa.ru', 'yoomoney.ru'].some(
        (allowed) => host === allowed || host.endsWith('.' + allowed)
      )
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
