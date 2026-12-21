import React, { useEffect } from 'react';

import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import ProfileBreadcrumbs from '@/modules/profile/profileBreadcrumbs.jsx';
import ModalOrder from './modalOrder.jsx';
import ModalOrderDelete from './modalOrderDelete.jsx';
import OrdersList from './ordersList.jsx';
import OrderHistoryStatus from '../orderHistoryStatus';

import { useProfileStore, useHeaderStoreNew } from '@/components/store.js';
import {
  canRunForegroundOrderPoll,
  shouldPollOrderHistory,
} from '@/utils/orderHistory';

export default function OrderPC({ this_module, city }) {
  const [getOrderList, orderList, orderListState] = useProfileStore((state) => [
    state.getOrderList,
    state.orderList,
    state.orderListState,
  ]);

  const [token] = useHeaderStoreNew((state) => [state.token]);
  const shouldPoll = shouldPollOrderHistory(orderList, orderListState);

  useEffect(() => {
    if (token && token?.length > 0) {
      getOrderList(this_module, city, token);
    }
  }, [token, city, this_module, getOrderList]);

  useEffect(() => {
    if (!token || token.length === 0 || !shouldPoll) {
      return undefined;
    }

    const poll = () => {
      if (canRunForegroundOrderPoll()) {
        getOrderList(this_module, city, token, { background: true });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        poll();
      }
    };

    const timer = setInterval(poll, 30 * 1000);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', poll);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', poll);
    };
  }, [token, city, this_module, shouldPoll, getOrderList]);

  return (
    <Grid
      container
      spacing={3}
      className="profilePagePCWrap"
      style={{ margin: 0, width: '100%' }}
    >
      <Grid className="Zakazy mainContainer">
        <Grid size={12}>
          <Typography variant="h5" component="h1">
            История заказов
          </Typography>
        </Grid>

        <Grid size={12} className="blockTable">
          <OrderHistoryStatus city={city} this_module={this_module} />
          <OrdersList token={token} this_module={this_module} city={city} />
        </Grid>
      </Grid>

      <ProfileBreadcrumbs />
      <ModalOrder />
      <ModalOrderDelete />
    </Grid>
  );
}
