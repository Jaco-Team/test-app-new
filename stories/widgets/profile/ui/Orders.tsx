import { Fragment, useEffect, useState } from 'react';
import {
  Box, Button, Dialog, DialogContent, Grid, IconButton, LinearProgress,
  SwipeableDrawer, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import {
  AddrDotsModalOrderIcon, ArrowRightMobile, CalendarIcon, CartModalOrderIcon, CheckIcon, CheckOrderMobile,
  CloseIcon_old, CookModalOrderIcon, DeleteOrderMobile, DeliveryModalOrderIcon, EyeHide_modalOrder,
  EyeShow_modalOrder, HomeModalOrderIcon, IconClose, MyAddrLocationIcon, PicupModalOrderIcon, ReloadIcon, SharpIcon, StoreOrderMobileModal,
} from '@/ui/Icons';
import { canRunForegroundOrderPoll } from '@/utils/orderHistory';
import { isOrderReviewEligible } from '@/modules/clientFeedback/clientFeedbackEligibility';
import { CancelOrder } from './CancelOrder';
import { OrderReviewDialog } from '@stories/features/order-review/ui/OrderReviewDialog';
import { orderTotal, statuses, type ProfileContentProps, type ProfileOrder, type ProfileScenario } from '@stories/entities/profile/model/demo';

type Props = {
  mobile: boolean; orders: ProfileOrder[]; onChange: (orders: ProfileOrder[]) => void;
  onRepeat: ProfileContentProps['onRepeatOrder'];
  scenario: ProfileScenario;
  initialOrder?: number;
};

const money = (value: number) => value.toLocaleString('ru-RU') + ' ₽';
const date = (order: ProfileOrder) => order.date.toLocaleDateString('ru-RU');
const deliverySteps = [CartModalOrderIcon, CookModalOrderIcon, DeliveryModalOrderIcon, HomeModalOrderIcon];
const pickupSteps = [CartModalOrderIcon, CookModalOrderIcon, PicupModalOrderIcon, HomeModalOrderIcon];
const stages = { cooking: 'Готовится', courier: 'В пути', ready: 'Готов' };
const orderStatus = (order: ProfileOrder) => order.status === 'active' && order.stage ? stages[order.stage] : statuses[order.status];

function statusText(order: ProfileOrder) {
  const end = order.closedAt || order.time;
  if (order.status === 'cancelled') return 'Отменили в ' + end;
  if (order.status === 'done') return (order.cafe ? 'Отдали в ' : 'Доставили в ') + end;
  if (order.stage === 'ready') return 'Ждёт в кафе, можно забирать';
  if (order.delayed) return 'Ваш заказ задерживается, но мы делаем всё возможное, чтобы вы скорее его получили. Благодарим за ожидание!';
  return (order.cafe ? 'Будет готов ' : 'Доставим ') + (order.preorder ? '' : 'до ') + (order.deadline || order.time);
}

// modules/profile/zakazy/PC/ordersList.jsx и mobile/orderMobile.js
export function Orders({ mobile, orders: history, onChange, onRepeat, scenario, initialOrder }: Props) {
  const [state, setState] = useState(scenario === 'orders-error' ? 'error' : scenario === 'orders-loading' ? 'loading' : 'ready');
  const orders = state === 'ready' ? history : [];
  // В демонстрации повторная загрузка возвращает текущий снимок заказов без сетевого запроса.
  useEffect(() => {
    if (state !== 'error') return;
    const retry = () => { if (canRunForegroundOrderPoll()) setState('ready'); };
    const timer = window.setInterval(retry, 30000);
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [state]);
  const status = <div className="order-history-status" role={state === 'error' ? 'alert' : 'status'} aria-live="polite">
    {state === 'loading' ? 'Загружаем заказы…' : state === 'error' ? <>
      Не удалось загрузить историю заказов. Попробуйте ещё раз.{' '}
      <Button sx={{ fontSize: 14, minHeight: 40 }} onClick={() => setState('ready')}>Повторить</Button>
    </> : !orders.length && 'У вас пока нет оформленных заказов.'}
  </div>;
  const [selected, select] = useState<number>(initialOrder);
  const [view, setView] = useState<'order' | 'cancel' | 'review'>('order');
  const current = orders.find(item => item.id === selected);
  const close = () => { select(undefined); setView('order'); };
  function patch(data: Partial<ProfileOrder>) {
    onChange(history.map(order => selected === order.id ? { ...order, ...data } : order));
  }
  function repeat(order: ProfileOrder) {
    if (onRepeat(order)) close();
  }
  return <>
    {mobile ?
      <div className="zakazyList" style={!orders.length ? { marginBottom: "85.470085470085vw" } : undefined}>
        <div className="zakazyHead"><span>номер</span><span>статус</span><span>дата</span><span>стоимость</span></div>
        {status}
        {orders.map(order => <button key={order.id} className={'profile-button ' + (order.status === 'active' ? 'zakazyItemСol' : 'zakazyItem')}
          data-status={order.status} aria-label={'Открыть заказ ' + order.id + ', ' + orderStatus(order)} onClick={() => select(order.id)}>
          <span>{order.id}</span>
          {order.status === 'active' ? <div className="zakazyGroupСol">
            <span>{orderStatus(order)}</span><span>{money(orderTotal(order))}</span><ArrowRightMobile />
          </div> : <>
            {order.status === 'done' ? <CheckOrderMobile /> : <DeleteOrderMobile fill="#cc0033" />}
            <span>{dayjs(order.date).locale('ru').format('D MMM').replace('.', '')}</span>
            <div className="zakazyGroup"><span>{money(orderTotal(order))}</span><ArrowRightMobile /></div>
          </>}
        </button>)}
      </div> :
      <Grid size={12} className="blockTable">
        {status}
        <Table>
          <TableHead><TableRow>{['статус заказа', 'номер', 'дата', 'время', 'сумма', ''].map(column =>
            <TableCell key={column}>{column}</TableCell>)}</TableRow></TableHead>
          <TableBody>{orders.map(order => <TableRow key={order.id}>
            <TableCell><div>
              {order.status === 'cancelled' ? <CloseIcon_old /> : order.status === 'done' ? <CheckIcon /> : <ReloadIcon />}
              <span>{orderStatus(order)}</span>
            </div></TableCell>
            <TableCell>{order.id}</TableCell><TableCell>{date(order)}</TableCell><TableCell>{order.time}</TableCell>
            <TableCell>{money(orderTotal(order))}</TableCell>
            <TableCell><button className="profile-button" aria-label={'Открыть заказ ' + order.id} onClick={() => select(order.id)}><span>Открыть</span></button></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </Grid>}
    {current && view !== 'cancel' && <OrderDetails mobile={mobile} order={current} close={close}
      cancel={() => setView('cancel')} repeat={() => repeat(current)} review={() => setView('review')} />}
    {current && view === 'cancel' && <CancelOrder mobile={mobile} back={() => setView('order')} failFirst={scenario === 'cancel-error'}
      confirm={reason => { patch({ status: 'cancelled', reason, closedAt: dayjs().format('HH:mm') }); close(); }} />}
    {current && view === 'review' && <OrderReviewDialog mobile={mobile} order={current} scenario={scenario}
      onClose={() => setView('order')} onSubmit={() => patch({ reviewed: true })} />}
  </>;
}

// PC/modalOrder.jsx и mobile/modalOrderMobile.js
function OrderDetails({ mobile, order, close, cancel, repeat, review }: {
  mobile: boolean; order: ProfileOrder; close: () => void; cancel: () => void; repeat: () => void; review: () => void;
}) {
  const [visible, setVisible] = useState(!mobile);
  const active = order.status === 'active';
  const title = 'Заказ ' + orderStatus(order).toLowerCase();
  const status = statusText(order);
  const steps = order.cafe ? (mobile ? pickupSteps.slice(0, 3) : pickupSteps) : deliverySteps;
  const step = order.status === 'done' ? 3 : !active ? -1 : !order.stage ? 0 : order.stage === 'cooking' ? 1 : 2;
  const warning = active && order.cafe && Number(order.deadline?.split(':')[0]) >= 21 &&
    <div className="header_warning_time"><span>Пожалуйста, заберите заказ в кафе до 22:00. В праздничные дни время получения заказа может быть увеличено до 22:30. Обращайте внимание на время, указанное после оформления заказа. Спасибо!</span></div>;
  const action = active ? 'Отменить заказ' : 'Повторить заказ';
  const meta = <><SharpIcon /><span className="order_num">{order.id}</span>
    <CalendarIcon /><span>{date(order)} {order.time}</span></>;
  const city = order.address.split(',')[0];
  const address = visible ? <span>{order.cafe ? city + ', ' + order.cafe : order.address}</span> : mobile
    ? <div className="divGroup"><span>{city}</span><AddrDotsModalOrderIcon className="svgGroup" aria-hidden="true" /></div>
    : <span><span>{city} </span><AddrDotsModalOrderIcon className="long" aria-hidden="true" /></span>;
  const show = <button type="button" className="profile-button svgEye" aria-label={visible ? 'Скрыть адрес' : 'Показать адрес'} onClick={() => setVisible(!visible)}>
    {visible ? <EyeShow_modalOrder /> : <EyeHide_modalOrder />}
  </button>;
  const eligible = isOrderReviewEligible({
    order_id: order.id, point_id: order.pointId, status_order: order.status === 'done' ? 6 : 1,
    is_delete: Number(order.status === 'cancelled'), feedback: { available: order.canReview },
  });
  const stepsRow = (!mobile || (active && order.stage)) && <div className={mobile ? 'zakazySvgGroup' + (order.cafe ? ' pickup' : '') : 'header_status_icon'} aria-hidden="true">
    {steps.map((Icon, index) => <Fragment key={index}>
      {index > 0 && <LinearProgress className={index <= step ? 'active' : ''} variant="determinate" value={index <= step ? 100 : 0} />}
      <div className={[(mobile ? 'zakazyCircle' : ''), index <= step ? 'active' : ''].join(' ')}><Icon fill="#fff" /></div>
    </Fragment>)}
  </div>;
  const lines = order.cafe ? order.items : [...order.items, { id: 'delivery', name: 'Доставка', count: 1, price: order.deliveryFee ?? 0 }];
  const feedback = eligible && <Box sx={mobile ? { mb: 2, mx: '5.1282051282051vw' } : { display: 'flex', justifyContent: 'center', mt: 4 }}>
    <Button size="large" variant="outlined" onClick={review} fullWidth={mobile}
      sx={{ borderRadius: 999, ...(mobile ? { minHeight: 48 } : { minWidth: 240 }) }}>
      {order.reviewed ? 'Моя оценка заказа' : 'Оценить заказ'}
    </Button>
  </Box>;
  const dismiss = <IconButton className="closeButton" onClick={close} aria-label="Закрыть"><IconClose /></IconButton>;
  if (mobile) return <SwipeableDrawer anchor="bottom" open disableSwipeToOpen onOpen={() => {}} onClose={close} id="ZakazyModalOrder" className="profile-dialog"
    slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}>
    <div className="ContainerZakazyModalOrder">
      <button type="button" className="Line" aria-label="Закрыть" onClick={close} />
      <div className="zakazyLogin"><span>{title}</span></div>
      <div className="zakazyTimeText"><span>{status}</span></div>{stepsRow}{warning}
      <div className="zakazyDivider" /><div className="zakazy_dop_1">{meta}</div>
      <div className="zakazy_dop_2">{order.cafe
        ? <><StoreOrderMobileModal /><div className="pickup-address"><span>{city}, {order.cafe}</span></div></>
        : <><MyAddrLocationIcon />{address}{show}</>}</div>
      <div className="zakazyDivider" /><div className="zakazySum"><span>Состав заказа и стоимость:</span><span>{money(orderTotal(order))}</span></div>
      {lines.map(item => <div key={item.id} className="zakazyOrder"><span>{item.count}</span><span>{item.name}</span><span>{money(item.price * item.count)}</span></div>)}
      {feedback}
      <Button className={active ? 'zakazyBTN' : 'zakazyRepeat'} variant={active ? 'outlined' : 'contained'} onClick={active ? cancel : repeat}><span>{action}</span></Button>
    </div>
  </SwipeableDrawer>;
  return <Dialog open className="profile-dialog modalOrderPC" onClose={close} slotProps={{ paper: { 'aria-label': title } }}>
    <DialogContent><div className="container">
      {dismiss}
      <div>
        <Grid size={12} className="header_status"><Typography variant="h5" component="h1">{title}</Typography></Grid>
        <Grid size={12} className="header_time"><Typography variant="h5" component="span">{status}</Typography></Grid>
        {stepsRow}{warning}
        <Grid size={12} className="header_addr_table">
          <div>{meta}</div>
          <div><div><div><MyAddrLocationIcon /></div><div className="order_city">{address}</div></div><div>{show}</div></div>
        </Grid>
        <Grid size={12} className="header_cart_table">
          <div className="table_header"><span>Состав и стоимость заказа:</span><span>{money(orderTotal(order))}</span></div>
          {lines.map(item => <div key={item.id}><div><span>{item.count}</span><span>{item.name}</span></div><span>{money(item.price * item.count)}</span></div>)}
        </Grid>
        {feedback}
        <Grid size={12} className="header_btn"><div><button className="profile-button" onClick={active ? cancel : repeat}>{action}</button></div></Grid>
      </div>
    </div></DialogContent>
  </Dialog>;
}
