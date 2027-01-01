import { useEffect, useState } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';
import dayjs from 'dayjs';
import {
  OrderDetails,
  OrderHistory,
} from '@/storefront/widgets/profile/ui/OrderViews';
import '@/storefront/widgets/profile/ui/CancelOrder.scss';
import { canRunForegroundOrderPoll } from '@/storefront/shared/lib/orderHistory';
import { isOrderReviewEligible } from '@/storefront/features/order-review/eligibility';
import { CancelOrder } from '@/storefront/widgets/profile/ui/CancelOrder';
import { OrderReviewDialog } from '@stories/features/order-review/ui/OrderReviewDialog';
import {
  orderTotal,
  statuses,
  type ProfileContentProps,
  type ProfileOrder,
  type ProfileScenario,
} from '@stories/entities/profile/model/demo';

type Props = {
  mobile: boolean;
  orders: ProfileOrder[];
  onChange: (orders: ProfileOrder[]) => void;
  onRepeat: ProfileContentProps['onRepeatOrder'];
  scenario: ProfileScenario;
  initialOrder?: number;
};

const stages = { cooking: 'Готовится', courier: 'В пути', ready: 'Готов' };
const orderStatus = (order: ProfileOrder) =>
  order.status === 'active' && order.stage
    ? stages[order.stage]
    : statuses[order.status];

function statusText(order: ProfileOrder) {
  const end = order.closedAt || order.time;
  if (order.status === 'cancelled') return 'Отменили в ' + end;
  if (order.status === 'done')
    return (order.cafe ? 'Отдали в ' : 'Доставили в ') + end;
  if (order.stage === 'ready') return 'Ждёт в кафе, можно забирать';
  if (order.delayed)
    return 'Ваш заказ задерживается, но мы делаем всё возможное, чтобы вы скорее его получили. Благодарим за ожидание!';
  return (
    (order.cafe ? 'Будет готов ' : 'Доставим ') +
    (order.preorder ? '' : 'до ') +
    (order.deadline || order.time)
  );
}

export function Orders({
  mobile,
  orders: history,
  onChange,
  onRepeat,
  scenario,
  initialOrder,
}: Props) {
  const [state, setState] = useState(
    scenario === 'orders-error'
      ? 'error'
      : scenario === 'orders-loading'
        ? 'loading'
        : 'ready'
  );
  const orders = state === 'ready' ? history : [];
  // В демонстрации повторная загрузка возвращает текущий снимок заказов без сетевого запроса.
  useEffect(() => {
    if (state !== 'error') return;
    const retry = () => {
      if (canRunForegroundOrderPoll()) setState('ready');
    };
    const timer = window.setInterval(retry, 30000);
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [state]);
  const [failNext, setFailNext] = useState(scenario === 'cancel-error');
  const [selected, select] = useState<number | undefined>(initialOrder);
  const [view, setView] = useState<'order' | 'cancel' | 'review'>('order');
  const current = orders.find((item) => item.id === selected);
  const close = () => {
    select(undefined);
    setView('order');
  };
  function patch(data: Partial<ProfileOrder>) {
    onChange(
      history.map((order) =>
        selected === order.id ? { ...order, ...data } : order
      )
    );
  }
  function repeat(order: ProfileOrder) {
    if (onRepeat(order)) close();
  }
  const rows = orders.map((order) => ({
    ...order,
    date: order.date.toLocaleDateString('ru-RU'),
    label: orderStatus(order),
    sum: orderTotal(order),
  }));
  return (
    <>
      <OrderHistory
        mobile={mobile}
        orders={rows}
        state={state}
        retry={() => setState('ready')}
        select={(id) => select(id)}
      />
      {current && view !== 'cancel' && (
        <DemoOrderDetails
          mobile={mobile}
          order={current}
          close={close}
          cancel={() => setView('cancel')}
          repeat={() => repeat(current)}
          review={() => setView('review')}
        />
      )}
      {current && view === 'cancel' && (
        <CancelOrder
          mobile={mobile}
          back={() => setView('order')}
          confirm={(reason) => {
            if (failNext) {
              setFailNext(false);
              throw new Error('Сбой отмены');
            }
            patch({
              status: 'cancelled',
              reason,
              closedAt: dayjs().format('HH:mm'),
            });
            close();
          }}
        />
      )}
      {current && view === 'review' && (
        <OrderReviewDialog
          mobile={mobile}
          order={current}
          scenario={scenario}
          onClose={() => setView('order')}
          onSubmit={() => patch({ reviewed: true })}
        />
      )}
    </>
  );
}

function DemoOrderDetails({
  mobile,
  order,
  close,
  cancel,
  repeat,
  review,
}: {
  mobile: boolean;
  order: ProfileOrder;
  close: () => void;
  cancel: () => void;
  repeat: () => void;
  review: () => void;
}) {
  const active = order.status === 'active';
  const title = 'Заказ ' + orderStatus(order).toLowerCase();
  const status = statusText(order);
  const step =
    order.status === 'done'
      ? 3
      : !active
        ? -1
        : !order.stage
          ? 0
          : order.stage === 'cooking'
            ? 1
            : 2;
  const eligible = isOrderReviewEligible({
    order_id: order.id,
    point_id: order.pointId,
    status_order: order.status === 'done' ? 6 : 1,
    is_delete: Number(order.status === 'cancelled'),
    feedback: { available: order.canReview },
  });
  const lines = order.cafe
    ? order.items
    : [
        ...order.items,
        {
          id: 'delivery',
          name: 'Доставка',
          count: 1,
          price: order.deliveryFee ?? 0,
        },
      ];
  return (
    <OrderDetails
      mobile={mobile}
      order={{
        id: order.id,
        city: order.address.split(',')[0],
        address: order.address,
        cafe: order.cafe,
        active,
        title,
        status,
        sum: orderTotal(order),
        dateTime: order.date.toLocaleDateString('ru-RU') + ' ' + order.time,
        showSteps: !mobile || Boolean(active && order.stage),
        progress: [0, 1, 2, 3].map((index) => (index <= step ? 1 : -1)),
        warning: Boolean(
          active && order.cafe && Number(order.deadline?.split(':')[0]) >= 21
        ),
        lines: lines.map((item) => ({
          ...item,
          total: item.price * item.count,
        })),
      }}
      close={close}
      cancel={cancel}
      repeat={repeat}
      review={
        eligible && (
          <Button
            size="large"
            variant="outlined"
            onClick={review}
            fullWidth={mobile}
          >
            {order.reviewed ? 'Моя оценка заказа' : 'Оценить заказ'}
          </Button>
        )
      }
    />
  );
}
