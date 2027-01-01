import { api } from '@/site/shared/api/client';
import type { Id, OrderDetails, OrderRef } from './contracts';

export interface OrderDetailsState {
  orderDetailsError: { city: string; order_id: Id; point_id: Id } | null;
  getOrder(
    module: 'zakazy',
    city: string,
    token: string,
    orderId: Id,
    pointId: Id
  ): Promise<void>;
}

interface OrderDialogState {
  modalOrder: OrderDetails;
  openModal: boolean;
  openModalDelete: boolean;
  dataOrder: OrderRef | null;
  orderDetailsError: OrderDetailsState['orderDetailsError'];
}

export function createOrderDetails(
  set: (patch: Partial<OrderDialogState>) => void,
  get: () => { openModal: boolean; closeOrder(): void },
  isCurrentSession: (token: string, city: string) => boolean,
  nextRevision: () => number,
  isCurrentRevision: (revision: number) => boolean
): OrderDetailsState['getOrder'] {
  return async (module, city, token, order_id, point_id) => {
    if (!isCurrentSession(token, city)) return;
    if (get().openModal) get().closeOrder();
    const revision = nextRevision();
    set({ orderDetailsError: null });
    const json = await api(module, {
      type: 'get_order',
      city_id: city,
      user_id: token,
      order_id,
      point_id,
    }).catch(() => null);
    if (!isCurrentRevision(revision) || !isCurrentSession(token, city)) return;
    if (json?.st === false || !json?.order) {
      set({ orderDetailsError: { city, order_id, point_id } });
      return;
    }
    set({
      modalOrder: { ...json, order: { ...json.order, order_id, point_id } },
      openModal: true,
      openModalDelete: false,
      dataOrder: { order_id, point_id },
    });
  };
}
