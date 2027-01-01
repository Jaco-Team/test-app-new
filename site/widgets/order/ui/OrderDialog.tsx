import { useCallback } from 'react';
import {
  useCitiesStore,
  useProfileStore,
  useCartStore,
  useHeaderStoreNew,
} from '@/site/entities/session';
import OrderReviewController, {
  isOrderReviewEligible,
} from '@/site/features/order-review/ui/OrderReviewController';
import { OrderDetails } from '@/storefront/widgets/profile/ui/OrderViews';
import { CancelOrder } from '@/storefront/widgets/profile/ui/CancelOrder';
import { useOrderPolling } from '../model/useOrderPolling';
import { detailView } from '../model/orderView';

export default function OrderDialog({ mobile = false }) {
  const token = useHeaderStoreNew((state) => state.token);
  const city = useCitiesStore((state) => state.thisCity);
  const [open, data, refresh, close, cancel, cancelling, back, confirm] =
    useProfileStore((state) => [
      state.openModal,
      state.modalOrder,
      state.getOrderRefresh,
      state.closeOrder,
      state.openModalDel,
      state.openModalDelete,
      state.closeModalDel,
      state.orderDel,
    ]);
  const order = data?.order;
  const id = order?.order_id;
  const point = order?.point_id;
  const details = open && order ? detailView(data, mobile) : null;
  const poll = useCallback(() => {
    if (city && id != null && point != null)
      return refresh('zakazy', city, token, id, point);
  }, [refresh, city, token, id, point]);
  useOrderPolling(Boolean(token && details?.active && !cancelling), poll);

  if (!details || !order || id == null || point == null) return null;
  if (cancelling)
    return (
      <CancelOrder
        mobile={mobile}
        back={back}
        confirm={(reason) => confirm('zakazy', token, reason)}
      />
    );
  return (
    <OrderDetails
      key={point + ':' + id}
      order={details}
      mobile={mobile}
      close={close}
      cancel={() => cancel(id, point)}
      repeat={() => useCartStore.getState().repeatOrder(data, mobile)}
      review={
        isOrderReviewEligible(order) && (
          <OrderReviewController order={order} token={token} />
        )
      }
    />
  );
}
