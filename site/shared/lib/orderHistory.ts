type Id = string | number;

export type OrderSummary = {
  id?: Id;
  order_id?: Id;
  point_id?: Id;
  status_order_?: Id;
  status_order?: Id;
  is_delete?: Id;
  type_status?: Id;
  sum_order?: string | number;
  date?: string;
  time?: string;
};
type OrderListState = 'idle' | 'loading' | 'ready' | 'error';
type OrderHistory = {
  orderList: OrderSummary[];
  orderListState: OrderListState;
  orderListError: string;
};
type HistoryDependencies = {
  get: () => OrderHistory;
  set: (
    patch: Partial<
      OrderHistory & {
        city: string;
        countsPending: null;
        count_orders: number;
        count_promo: number;
      }
    >
  ) => void;
  request: (
    module: 'zakazy',
    data: {
      type: 'get_my_orders_new_';
      city_id: string;
      user_id: string;
      __background?: boolean;
    }
  ) => Promise<{ st?: boolean; order_list?: OrderSummary[]; $user?: unknown }>;
  getToken: () => string | null;
  getCity: () => string | null;
};

export function isOrderActiveForPolling(order: OrderSummary) {
  if (!order || typeof order !== 'object') return false;
  if (parseInt(String(order.is_delete), 10) === 1) return false;
  const rawStatus = order.status_order_ ?? order.status_order;
  const status = parseInt(String(rawStatus), 10);
  if (Number.isFinite(status)) {
    return status >= 1 && status <= 5;
  }
  const typeStatus = parseInt(String(order.type_status), 10);
  return Number.isFinite(typeStatus) && typeStatus >= 1 && typeStatus <= 4;
}

export function shouldPollOrderHistory(
  orderList: OrderSummary[],
  orderListState: OrderListState = 'ready'
) {
  if (orderListState === 'idle' || orderListState === 'loading') return false;
  if (orderListState === 'error') return true;
  return Array.isArray(orderList) && orderList.some(isOrderActiveForPolling);
}

export function canRunForegroundOrderPoll() {
  if (
    typeof document !== 'undefined' &&
    document.visibilityState === 'hidden'
  ) {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  return true;
}

// Одинаковые запросы объединяются; старые ответы не заменяют свежую историю.
export function createOrderHistoryActions({
  set,
  get,
  request,
  getToken,
  getCity,
}: HistoryDependencies) {
  let revision = 0;
  let scope = '';
  let pending: { key: string; promise: Promise<boolean> } | null = null;
  const initial: OrderHistory = {
    orderList: [],
    orderListState: 'idle',
    orderListError: '',
  };
  return {
    ...initial,
    getOrderList(
      module: 'zakazy',
      city: string,
      token: string,
      { force = false, background = false } = {}
    ) {
      if (!token || token !== getToken() || (getCity() && getCity() !== city))
        return Promise.resolve(false);
      if (background && !force && !canRunForegroundOrderPoll()) {
        return Promise.resolve(false);
      }
      const key = `${module}:${city}:${token}`;
      if (pending?.key === key && !force) return pending.promise;
      const changed = scope !== key;
      scope = key;
      const id = ++revision;
      if (!background || changed) {
        set({
          ...(changed ? { orderList: [] } : {}),
          orderListState: 'loading',
          orderListError: '',
        });
      }
      const current = () =>
        revision === id &&
        scope === key &&
        getToken() === token &&
        (!getCity() || getCity() === city);
      const promise: Promise<boolean> = Promise.resolve().then(async () => {
        try {
          if (!current()) return false;
          const payload = {
            type: 'get_my_orders_new_' as const,
            city_id: city,
            user_id: token,
            ...(background ? { __background: true } : {}),
          };
          const response = await request(module, payload);
          if (!current()) return false;
          if (
            response?.st === false ||
            !Array.isArray(response?.order_list) ||
            response?.$user === null
          )
            throw new Error('history_unavailable');
          set({
            orderList: response.order_list,
            city,
            orderListState: 'ready',
            orderListError: '',
          });
          return true;
        } catch {
          if (
            current() &&
            (!background ||
              !Array.isArray(get().orderList) ||
              get().orderList.length === 0)
          ) {
            set({
              orderListState: 'error',
              orderListError:
                'Не удалось загрузить историю заказов. Попробуйте ещё раз.',
            });
          }
          return false;
        } finally {
          if (pending?.promise === promise) pending = null;
        }
      });
      pending = { key, promise };
      return promise;
    },
    clearOrderList() {
      revision += 1;
      scope = '';
      pending = null;
      set({
        orderList: [],
        orderListState: 'idle',
        orderListError: '',
        countsPending: null,
        count_orders: 0,
        count_promo: 0,
      });
    },
  };
}
