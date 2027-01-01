import Cookies from 'js-cookie';
import { checkoutOwnerKey } from '@/site/shared/lib/cardCheckout';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import { paidCartKey } from '@/site/shared/lib/paidOrderConfirmation';
import { sha256Hex } from '@/site/shared/lib/requestDigest';
import type { CartState, CheckoutCart, StoredCart } from './cart';
import type { CitiesState } from './cities';

export const readStoredCart = () => getLocalStorageJson<StoredCart>('setCart');

export function forgetSavedCheckout(token: string) {
  const saved = readStoredCart();
  if (
    !saved ||
    (saved.checkoutOwner && saved.checkoutOwner !== checkoutOwnerKey(token))
  )
    return;
  const { city, items, updatedAt } = saved;
  setLocalStorageItem('setCart', JSON.stringify({ city, items, updatedAt }));
}

export function expiredCheckout(updatedAt: number) {
  return (
    !Number.isFinite(updatedAt) ||
    updatedAt <= 0 ||
    updatedAt > Date.now() ||
    Date.now() - updatedAt > 3 * 24 * 60 * 60 * 1000
  );
}

function cartVersion(updatedAt: number, revision = '') {
  return sha256Hex(JSON.stringify([updatedAt, revision]));
}

function matchesSavedCart(saved: StoredCart, expected: CheckoutCart) {
  return (
    saved.city?.link === expected.city &&
    saved.checkoutOwner === expected.ownerKey &&
    cartVersion(Number(saved.updatedAt), saved.cartRevision) ===
      expected.cartVersion &&
    Array.isArray(saved.items) &&
    saved.items.every((item) => item?.count != null) &&
    paidCartKey(saved.items) === expected.cartKey
  );
}

type VersionedCart = Pick<
  CartState,
  'items' | 'cartUpdatedAt' | 'cartRevision'
>;

export function captureCheckoutCart(
  { items, cartUpdatedAt, cartRevision }: VersionedCart,
  token: string,
  city: string
): CheckoutCart {
  return {
    city,
    ownerKey: checkoutOwnerKey(token),
    cartKey: paidCartKey(items),
    cartVersion: cartVersion(cartUpdatedAt, cartRevision),
  };
}

export function canClearCart(
  state: VersionedCart & Pick<CartState, 'pendingCatalogItems'>,
  token: string,
  city: string | null,
  expected: CheckoutCart
) {
  const savedToken = getLocalStorageItem('token') || Cookies.get('token');
  if (
    !token ||
    (savedToken && savedToken !== token) ||
    checkoutOwnerKey(token) !== expected.ownerKey ||
    city !== expected.city
  )
    return false;
  const saved = readStoredCart();
  // После возврата из банка каталог мог ещё не загрузиться.
  const items = state.pendingCatalogItems ?? state.items;
  if (!state.cartUpdatedAt && !items.length)
    return Boolean(saved && matchesSavedCart(saved, expected));
  return (
    paidCartKey(items) === expected.cartKey &&
    cartVersion(state.cartUpdatedAt, state.cartRevision) ===
      expected.cartVersion &&
    (!saved?.items || matchesSavedCart(saved, expected))
  );
}

export function persistCart(
  state: VersionedCart &
    Pick<
      CartState,
      | 'pendingCatalogItems'
      | 'sdacha'
      | 'summDiv'
      | 'comment'
      | 'typePay'
      | 'orderPic'
      | 'orderAddr'
      | 'typeOrder'
      | 'dateTimeOrder'
    >,
  token: string,
  cityState: Pick<CitiesState, 'thisCity' | 'thisCityList'>,
  opts: { touch?: boolean; expected?: CheckoutCart } = { touch: true }
) {
  if (typeof window === 'undefined') return;
  if (state.pendingCatalogItems && !opts.expected) return;

  const savedToken = getLocalStorageItem('token') || Cookies.get('token');
  const city = cityState.thisCity
    ? (cityState.thisCityList.find(
        (item) => item?.link === cityState.thisCity
      ) ?? { link: cityState.thisCity })
    : (getLocalStorageJson('setCity') ?? undefined);

  const saved =
    opts.expected || !opts.touch || (savedToken && !token)
      ? readStoredCart()
      : null;
  if (opts.expected && (!saved || !matchesSavedCart(saved, opts.expected)))
    return;
  // Пересчёт цен или фоновый ответ не должны перезаписывать
  // пользовательские изменения из другой вкладки.
  if (
    !opts.touch &&
    saved &&
    state.cartUpdatedAt &&
    (saved.updatedAt !== state.cartUpdatedAt ||
      (saved.cartRevision ?? '') !== state.cartRevision)
  )
    return;

  const updatedAt = opts.touch
    ? Date.now()
    : state.cartUpdatedAt || Number(saved?.updatedAt || 0);
  // Два самостоятельных изменения возможны даже в одну миллисекунду.
  const cartRevision = opts.touch
    ? (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2))
    : state.cartRevision;
  const save = (data: StoredCart) => {
    const persisted = setLocalStorageItem('setCart', JSON.stringify(data));
    return {
      cartUpdatedAt: updatedAt,
      cartRevision,
      cartStorageFailed: !persisted,
    };
  };
  // В другой вкладке уже сменился аккаунт или проверка сохранённой сессии ещё идёт.
  if (savedToken && savedToken !== token) {
    if (token) return;
    if (
      saved?.checkoutOwner === checkoutOwnerKey(savedToken) &&
      saved.city?.link === city?.link &&
      !expiredCheckout(Number(saved.updatedAt))
    ) {
      if (!opts.touch) return;
      return save({ ...saved, items: state.items, updatedAt, cartRevision });
    }
  }

  const data = {
    updatedAt,
    cartRevision,
    city,
    items: state.items,
    ...(token && {
      checkoutOwner: checkoutOwnerKey(token),
      sdacha: state.sdacha,
      summDiv: state.summDiv,
      comment: state.comment,
      typePay: state.typePay,
      orderPic: state.orderPic,
      orderAddr: state.orderAddr,
      typeOrder: state.typeOrder,
      dateTimeOrder: state.dateTimeOrder,
    }),
  };

  return save(data);
}
