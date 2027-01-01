import { api } from '@/site/shared/api/client';
import { reachGoal } from '@/site/shared/analytics/metrika';
import { createOrderHistoryActions } from '@/site/shared/lib/orderHistory';
import { createOrderDetails } from './orderDetails';
import type { AccountPorts } from './ports';
import type { ProfileActionContext, ProfileState } from './profile';

// Для отмены достаточно сохранённых идентификаторов или открытого заказа.
const resolveOrderIds = (get: () => ProfileState) => {
  const st = get();
  return {
    order_id:
      st?.dataOrder?.order_id ?? st?.modalOrder?.order?.order_id ?? null,
    point_id:
      st?.dataOrder?.point_id ?? st?.modalOrder?.order?.point_id ?? null,
  };
};

export function createProfileOrders({
  set,
  get,
  stores,
  isCurrentSession,
}: ProfileActionContext<AccountPorts>) {
  let orderRevision = 0;
  const actions = {
    // установить год в Истории заказов в мобильной версии
    setYear: (year) => {
      set({ year });
    },

    // открытие/закрытие модалки выбора года в Истории заказов в мобильной версии
    setActiveModalYear: (active, list) => {
      const yearList = list.flatMap((item) =>
        item.year == null ? [] : [{ name: item.year }]
      );
      set({
        openModalYear: active,
        yearList,
        ...(list.length && { orderList: list }),
      });
    },
    ...createOrderHistoryActions({
      set,
      get,
      request: api,
      getToken: () => stores.header.getState().token,
      getCity: () => stores.cities.getState().thisCity,
    }),
    getOrder: createOrderDetails(
      set,
      get,
      isCurrentSession,
      () => ++orderRevision,
      (revision) => revision === orderRevision
    ),

    getOrderRefresh: async (
      this_module,
      city,
      userToken,
      order_id,
      point_id
    ) => {
      const current = get().modalOrder.order;
      order_id ??= current?.order_id;
      point_id ??= current?.point_id;
      if (
        !get().openModal ||
        get().openModalDelete ||
        !order_id ||
        !point_id ||
        current?.order_id !== order_id ||
        current.point_id !== point_id ||
        !isCurrentSession(userToken, city)
      )
        return;

      const revision = ++orderRevision;
      const json = await api(this_module, {
        type: 'get_order',
        city_id: city,
        user_id: userToken,
        order_id,
        point_id,
        __background: true,
      });
      if (
        revision !== orderRevision ||
        !isCurrentSession(userToken, city) ||
        json?.st === false ||
        !json?.order
      )
        return;

      set({
        modalOrder: { ...json, order: { ...json.order, order_id, point_id } },
      });
    },

    closeOrder: () => {
      orderRevision++;
      set({
        openModal: false,
        openModalDelete: false,
        modalOrder: {},
        orderDetailsError: null,
        dataOrder: null,
      });
    },
    openModalDel: (order_id, point_id) => {
      orderRevision++;
      set({
        openModalDelete: true,
        dataOrder: order_id && point_id ? { order_id, point_id } : null,
      });
    },
    closeModalDel: () => {
      orderRevision++;
      set({
        openModalDelete: false,
        dataOrder: null,
      });
    },
    orderDel: async (this_module, userToken, text) => {
      if (!isCurrentSession(userToken)) return;
      if (!text || !text.trim()) {
        stores.header
          .getState()
          .setActiveModalAlert(true, 'Укажите причину отмены заказа', false);
        return;
      }

      const { order_id, point_id } = resolveOrderIds(get);

      if (!order_id || !point_id) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Откройте заказ заново и попробуйте отменить ещё раз',
            false
          );
        return;
      }

      const data = {
        type: 'close_order' as const,
        user_id: userToken,
        ans: text,
        order_id,
        point_id,
      };

      const revision = ++orderRevision;
      const cityId = stores.cities.getState().thisCity;
      const current = () =>
        revision === orderRevision &&
        isCurrentSession(userToken) &&
        cityId === stores.cities.getState().thisCity;
      const json = await api(this_module, data);
      if (!current()) return;
      let canceled = json?.st === true;
      if (json?.transport_error && cityId) {
        const status = await api('zakazy', {
          type: 'get_order',
          city_id: cityId,
          user_id: userToken,
          order_id,
          point_id,
        });
        if (!current()) return;
        canceled =
          status?.st !== false && Number(status?.order?.is_delete) === 1;
        if (!canceled) {
          stores.header
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось подтвердить отмену. Проверьте статус в истории заказов.',
              false
            );
          return;
        }
      }

      if (canceled) {
        get().closeOrder();
        if (cityId)
          get().getOrderList('zakazy', cityId, userToken, { force: true });

        reachGoal('del_order', undefined, cityId ?? undefined);
      } else {
        stores.header.getState().setActiveModalAlert(true, json?.text, false);
      }
    },
  } satisfies Partial<ProfileState>;

  return {
    actions,
    invalidate() {
      orderRevision++;
      get().clearOrderList();
    },
  };
}
