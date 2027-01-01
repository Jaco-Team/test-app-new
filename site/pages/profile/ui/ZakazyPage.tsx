import type { SitePageProps } from '@/site/shared/model/siteTypes';
import { useCallback, useEffect } from 'react';
import { useProfileStore, useHeaderStoreNew } from '@/site/entities/session';
import { shouldPollOrderHistory } from '@/site/shared/lib/orderHistory';
import { OrderHistory } from '@/storefront/widgets/profile/ui/OrderViews';
import ProfilePage from './ProfileShell';
import OrderDialog from '@/site/widgets/order/ui/OrderDialog';
import { historyRow } from '@/site/widgets/order/model/orderView';
import { useOrderPolling } from '@/site/widgets/order/model/useOrderPolling';

export default function OrderPage({
  page,
  city,
  this_module = 'zakazy',
}: SitePageProps<'zakazy'>) {
  const [load, history, state, open, session, failed] = useProfileStore(
    (store) => [
      store.getOrderList,
      store.orderList,
      store.orderListState,
      store.getOrder,
      store.sessionRevision,
      store.orderDetailsError,
    ]
  );
  const token = useHeaderStoreNew((store) => store.token);
  useEffect(() => {
    if (token) load(this_module, city, token);
  }, [token, city, this_module, load, session]);

  const poll = useCallback(
    () => load(this_module, city, token, { background: true }),
    [load, city, token, this_module]
  );
  useOrderPolling(
    Boolean(token && shouldPollOrderHistory(history, state)),
    poll
  );

  return (
    <ProfilePage page={page} city={city} section="zakazy">
      {({ mobile }) => (
        <>
          <OrderHistory
            mobile={mobile}
            orders={(history ?? []).map(historyRow)}
            state={state}
            failedOrder={
              failed?.city === city
                ? {
                    id: Number(failed.order_id),
                    pointId: Number(failed.point_id),
                  }
                : undefined
            }
            retry={() => load(this_module, city, token, { force: true })}
            select={(id, point) => open(this_module, city, token, id, point)}
          />
          {/* На телефоне карточка заказа открывается также из нижней панели сайта. */}
          {!mobile && <OrderDialog />}
        </>
      )}
    </ProfilePage>
  );
}
