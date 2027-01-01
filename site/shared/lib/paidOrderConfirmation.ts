import { validRecommendationExperiment } from './recommendations';
import { sha256Hex } from './requestDigest';
import {
  getSessionStorageJson,
  setSessionStorageItem,
  removeSessionStorageItem,
} from '@/site/shared/lib/browserStorage';

type Id = number | string;
type PendingPaymentInput = {
  orderId?: Id;
  pointId?: Id;
  city: string;
  method?: string;
  createdAt?: number;
  startedAt?: number;
  cartKey?: string;
  cartVersion?: string;
  ownerKey?: string;
  trackPurchase?: boolean;
  recommendationExperiment?: unknown;
};
export type PendingPayment = Required<PendingPaymentInput> & {
  orderId: number;
  pointId: number;
  method: 'sbp' | 'online';
  recommendationExperiment: ReturnType<typeof validRecommendationExperiment>;
};
type OrderSnapshot = {
  order?: {
    order_id?: Id;
    point_id?: Id;
    sum_order?: Id;
    type_order_?: Id;
    type_order?: Id;
  };
  items?: {
    id?: Id;
    item_id?: Id;
    cat_name?: string;
    name?: string;
    price?: number;
    count?: number;
  }[];
};
type PaymentResponse = { st?: boolean; status?: string };
type ConfirmationState =
  'idle' | 'checking' | 'timeout' | 'confirmed' | 'canceled';
type ConfirmationResult =
  ConfirmationState | 'missing' | 'stale' | 'pending' | 'unavailable';
type PaymentState = {
  pendingPaidOrder: PendingPayment | null;
  paidConfirmationState: ConfirmationState;
  paidConfirmationMessage: string;
  paidConfirmationNavigate: boolean;
};
type PaidOrderDependencies = {
  set: (patch: Partial<PaymentState>) => void;
  get: () => PaymentState;
  request: (
    module: 'cart',
    data: {
      type: 'confirm_paid_order';
      __retryAttempts: number;
      token: string;
      point_id: number;
      order_id: number;
    }
  ) => Promise<PaymentResponse>;
  getToken: () => string | null;
  getCity: () => string | null;
  onConfirmed: (
    order: PendingPayment,
    token: string,
    snapshot: OrderSnapshot | null
  ) => Promise<void> | void;
};

const STORAGE_KEY = 'jaco_pending_paid_order';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const CONFIRMATION_INTERVAL_MS = 3000;
export const CONFIRMATION_TIMEOUT_MS = 60000;

export function paidCartKey(items: { id?: Id; item_id?: Id; count?: Id }[]) {
  const rows = (Array.isArray(items) ? items : [])
    .map((item) => [Number(item.item_id ?? item.id), Number(item.count)])
    .filter((row) => row[1] > 0)
    .sort((a, b) => a[0] - b[0]);
  return sha256Hex(JSON.stringify(rows));
}

export function savePendingPaidOrder(value: PendingPaymentInput) {
  const pending: PendingPayment = {
    orderId: Number(value?.orderId),
    pointId: Number(value?.pointId),
    city: value?.city,
    method: value?.method === 'sbp' ? 'sbp' : 'online',
    createdAt: Number(value?.createdAt) || Date.now(),
    startedAt:
      typeof value?.startedAt === 'number' &&
      Number.isFinite(value.startedAt) &&
      value.startedAt <= Date.now()
        ? value.startedAt
        : 0,
    cartKey:
      typeof value?.cartKey === 'string' && /^[a-f0-9]{64}$/.test(value.cartKey)
        ? value.cartKey
        : '',
    cartVersion:
      typeof value?.cartVersion === 'string' &&
      /^[a-f0-9]{64}$/.test(value.cartVersion)
        ? value.cartVersion
        : '',
    ownerKey:
      typeof value?.ownerKey === 'string' &&
      /^[a-f0-9]{64}$/.test(value.ownerKey)
        ? value.ownerKey
        : '',
    trackPurchase: value?.trackPurchase !== false,
    recommendationExperiment: validRecommendationExperiment(
      value?.recommendationExperiment
    ),
  };
  if (
    !Number.isSafeInteger(pending.orderId) ||
    pending.orderId <= 0 ||
    !Number.isSafeInteger(pending.pointId) ||
    pending.pointId <= 0 ||
    !['samara', 'togliatti'].includes(pending.city)
  )
    return null;
  // Идентификаторы, время и необратимые маркеры: состав, адрес и токены остаются в памяти.
  setSessionStorageItem(STORAGE_KEY, JSON.stringify(pending));
  return pending;
}

export function readPendingPaidOrder(token: string) {
  const value = getSessionStorageJson<PendingPayment>(STORAGE_KEY);
  if (!token) return null;
  if (
    !value ||
    value.ownerKey !== sha256Hex(token) ||
    !Number.isFinite(value.createdAt) ||
    value.createdAt > Date.now() ||
    Date.now() - value.createdAt > MAX_AGE_MS
  ) {
    clearPendingPaidOrder();
    return null;
  }
  return savePendingPaidOrder(value);
}
export function clearPendingPaidOrder() {
  removeSessionStorageItem(STORAGE_KEY);
}

// Контроллер находится вне React: закрытие модалки не отменяет подтверждение.
export function createPaidOrderConfirmation({
  set,
  get,
  request,
  getToken,
  getCity,
  onConfirmed,
}: PaidOrderDependencies) {
  let revision = 0;
  let timer: ReturnType<typeof setTimeout>;
  let deadlineTimer: ReturnType<typeof setTimeout>;
  let inFlight: Promise<ConfirmationResult> | null = null;
  let owner = '';
  let snapshot: OrderSnapshot | null = null;
  const stopTimers = () => {
    clearTimeout(timer);
    clearTimeout(deadlineTimer);
  };
  const current = (id: number, token: string, order: PendingPayment) =>
    revision === id &&
    getToken() === token &&
    get().pendingPaidOrder === order &&
    (!getCity() || getCity() === order.city);
  const initial: PaymentState = {
    pendingPaidOrder: null,
    paidConfirmationState: 'idle',
    paidConfirmationMessage: '',
    paidConfirmationNavigate: false,
  };
  const actions = {
    ...initial,
    registerPaidOrder(
      value: PendingPaymentInput,
      token: string,
      check?: OrderSnapshot
    ) {
      actions.resetPaidConfirmation();
      const order = savePendingPaidOrder({
        ...value,
        ownerKey: token ? sha256Hex(token) : '',
      });
      owner = token;
      snapshot = check || null;
      set({ pendingPaidOrder: order });
      return order;
    },
    restorePaidOrder(city: string) {
      if (get().pendingPaidOrder) return get().pendingPaidOrder;
      const token = getToken();
      if (!token) return null;
      const order = readPendingPaidOrder(token);
      if (!order || order.city !== city) return null;
      owner = token;
      set({ pendingPaidOrder: order });
      return order;
    },
    resetPaidConfirmation() {
      revision += 1;
      stopTimers();
      inFlight = null;
      owner = '';
      snapshot = null;
      clearPendingPaidOrder();
      set({
        pendingPaidOrder: null,
        paidConfirmationState: 'idle',
        paidConfirmationMessage: '',
        paidConfirmationNavigate: false,
      });
    },
    pausePaidConfirmation() {
      revision += 1;
      stopTimers();
      if (get().paidConfirmationState === 'checking')
        set({ paidConfirmationState: 'idle' });
    },
    startPaidConfirmation({
      retry = false,
    } = {}): Promise<ConfirmationResult | void> | void {
      const pending = get().pendingPaidOrder;
      const token = getToken();
      if (
        !pending ||
        !token ||
        (owner && owner !== token) ||
        (getCity() && getCity() !== pending.city)
      )
        return;
      if (['confirmed', 'canceled'].includes(get().paidConfirmationState))
        return;
      if (get().paidConfirmationState === 'checking' && !retry)
        return inFlight ?? undefined;
      // Ручной повтор не запускает второй запрос, пока первый ещё выполняется.
      if (inFlight)
        return inFlight.then(() => actions.startPaidConfirmation({ retry }));
      stopTimers();
      owner = token;
      const order =
        !pending.startedAt || retry
          ? savePendingPaidOrder({ ...pending, startedAt: Date.now() })
          : pending;
      if (!order) return;
      if (order !== pending) set({ pendingPaidOrder: order });
      const remaining =
        CONFIRMATION_TIMEOUT_MS - (Date.now() - order.startedAt);
      const timeout = () =>
        set({
          paidConfirmationState: 'timeout',
          paidConfirmationMessage:
            'Пока не удалось подтвердить заказ. Проверьте ещё раз — повторно оплачивать его не нужно.',
        });
      if (remaining <= 0) {
        timeout();
        return;
      }
      set({
        paidConfirmationState: 'checking',
        paidConfirmationNavigate: true,
        paidConfirmationMessage: 'Проверяем оплату и подтверждаем заказ…',
      });
      const id = revision;
      deadlineTimer = setTimeout(() => {
        if (!current(id, token, order)) return;
        clearTimeout(timer);
        timeout();
      }, remaining);
      return actions.checkPaidOrder();
    },
    checkPaidOrder(): Promise<ConfirmationResult> {
      if (['confirmed', 'canceled'].includes(get().paidConfirmationState))
        return Promise.resolve(get().paidConfirmationState);
      if (inFlight) return inFlight;
      const order = get().pendingPaidOrder;
      const token = getToken();
      if (!order || !token || (owner && owner !== token))
        return Promise.resolve('missing');
      const id = revision;
      const promise = Promise.resolve()
        .then(async (): Promise<ConfirmationResult> => {
          let response: PaymentResponse | null;
          try {
            response = await request('cart', {
              type: 'confirm_paid_order',
              __retryAttempts: 1,
              token,
              point_id: order.pointId,
              order_id: order.orderId,
            });
          } catch {
            response = null;
          }
          if (!current(id, token, order)) return 'stale';
          if (response?.st === true && response.status === 'confirmed') {
            stopTimers();
            clearPendingPaidOrder();
            set({
              paidConfirmationState: 'confirmed',
              paidConfirmationMessage: 'Оплата подтверждена. Заказ оформлен.',
            });
            try {
              await onConfirmed(order, token, snapshot);
            } catch {
              /* Оплаченный заказ не становится неоплаченным при сбое интерфейса. */
            }
            return 'confirmed';
          }
          if (response?.st === true && response.status === 'canceled') {
            stopTimers();
            clearPendingPaidOrder();
            set({
              paidConfirmationState: 'canceled',
              paidConfirmationMessage:
                'Заказ отменён. Если деньги списаны, проверьте возврат в банке или обратитесь в поддержку.',
            });
            return 'canceled';
          }
          if (get().paidConfirmationState === 'checking') {
            set({
              paidConfirmationMessage:
                response?.st === true && response.status === 'pending'
                  ? 'Проверяем оплату и подтверждаем заказ…'
                  : 'Сервер временно недоступен. Продолжаем проверять заказ — повторно оплачивать его не нужно.',
            });
            timer = setTimeout(() => {
              void actions.checkPaidOrder();
            }, CONFIRMATION_INTERVAL_MS);
          }
          return response?.st === true && response.status === 'pending'
            ? 'pending'
            : 'unavailable';
        })
        .finally(() => {
          if (inFlight === promise) inFlight = null;
        });
      inFlight = promise;
      return promise;
    },
  };
  return actions;
}
