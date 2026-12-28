export function isOrderActiveForPolling(order) {
  if (!order || typeof order !== 'object') return false;
  if (parseInt(order.is_delete, 10) === 1) return false;
  const rawStatus = order.status_order_ ?? order.status_order;
  const status = parseInt(rawStatus, 10);
  if (Number.isFinite(status)) {
    return status >= 1 && status <= 5;
  }
  const typeStatus = parseInt(order.type_status, 10);
  return Number.isFinite(typeStatus) && typeStatus >= 1 && typeStatus <= 4;
}

export function shouldPollOrderHistory(orderList, orderListState = 'ready') {
  if (orderListState === 'idle' || orderListState === 'loading') return false;
  if (orderListState === 'error') return true;
  return Array.isArray(orderList) && orderList.some(isOrderActiveForPolling);
}

export function canRunForegroundOrderPoll() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  return true;
}

// Одинаковые запросы объединяются; старые ответы не заменяют свежую историю.
export function createOrderHistoryActions({ set, get, request, getToken, getCity }) {
  let revision = 0;
  let scope = '';
  let pending = null;
  return {
    orderList: [], orderListState: 'idle', orderListError: '',
    getOrderList(module, city, token, { force = false, background = false } = {}) {
      if (!token || token !== getToken()) return Promise.resolve(false);
      if (background && !force && !canRunForegroundOrderPoll()) {
        return Promise.resolve(false);
      }
      const key = `${module}:${city}:${token}`;
      if (pending?.key === key && !force) return pending.promise;
      const changed = scope !== key;
      scope = key;
      const id = ++revision;
      if (!background || changed) {
        set({ ...(changed ? { orderList: [] } : {}), orderListState: 'loading', orderListError: '' });
      }
      const current = () => revision === id && scope === key && getToken() === token && (!getCity() || getCity() === city);
      const promise = Promise.resolve().then(async () => {
        try {
          const payload = {
            type: 'get_my_orders_new_',
            city_id: city,
            user_id: token,
            ...(background ? { __background: true } : {}),
          };
          const response = await request(module, payload);
          if (!current()) return false;
          if (response?.st === false || !Array.isArray(response?.order_list) || response?.$user === null) throw new Error('history_unavailable');
          set({ orderList: response.order_list, city, orderListState: 'ready', orderListError: '' });
          return true;
        } catch {
          if (current() && (!background || !Array.isArray(get().orderList) || get().orderList.length === 0)) {
            set({ orderListState: 'error', orderListError: 'Не удалось загрузить историю заказов. Попробуйте ещё раз.' });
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
      revision += 1; scope = ''; pending = null;
      set({ orderList: [], orderListState: 'idle', orderListError: '', countsPending: null, count_orders: 0, count_promo: 0 });
    },
  };
}
