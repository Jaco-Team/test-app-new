import { Fragment, useState, type ReactNode } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  Grid,
  IconButton,
  LinearProgress,
  SwipeableDrawer,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@/storefront/shared/ui/PageMaterial';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import {
  EyeHide_modalOrder,
  EyeShow_modalOrder,
} from '@/storefront/shared/ui/icons/auth';
import {
  ArrowRightMobile,
  IconClose,
} from '@/storefront/shared/ui/icons/navigation';
import {
  AddrDotsModalOrderIcon,
  CalendarIcon,
  CartModalOrderIcon,
  CheckIcon,
  CheckOrderMobile,
  CloseIcon_old,
  CookModalOrderIcon,
  DeleteOrderMobile,
  DeliveryModalOrderIcon,
  HomeModalOrderIcon,
  MyAddrLocationIcon,
  PicupModalOrderIcon,
  ReloadIcon,
  SharpIcon,
  StoreOrderMobileModal,
} from '@/storefront/shared/ui/icons/order';

type OrderRow = {
  id: number;
  pointId: number;
  status: 'active' | 'done' | 'cancelled';
  label: string;
  sum: number;
  date: string;
  time: string;
};

type OrderDetail = {
  id: number;
  active: boolean;
  status: string;
  title: string;
  dateTime: string;
  city: string;
  address: string;
  cafe?: string;
  showSteps: boolean;
  progress: number[];
  warning: boolean;
  sum: number;
  lines: { id: string; name: string; count: number; total: number }[];
};

const money = (value: number) => value.toLocaleString('ru-RU') + ' ₽';
const deliverySteps = [
  CartModalOrderIcon,
  CookModalOrderIcon,
  DeliveryModalOrderIcon,
  HomeModalOrderIcon,
];
const pickupSteps = [
  CartModalOrderIcon,
  CookModalOrderIcon,
  PicupModalOrderIcon,
  HomeModalOrderIcon,
];

function shortDate(value: string) {
  const local = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value);
  const date = local
    ? dayjs(new Date(Number(local[3]), Number(local[2]) - 1, Number(local[1])))
    : dayjs(value);
  return date.isValid()
    ? date.locale('ru').format('D MMM').replace('.', '')
    : value;
}

export function OrderHistory({
  mobile,
  orders,
  state,
  retry,
  select,
  failedOrder,
}: {
  mobile: boolean;
  orders: OrderRow[];
  state: string;
  retry: () => void;
  select: (id: number, pointId: number) => void;
  failedOrder?: Pick<OrderRow, 'id' | 'pointId'>;
}) {
  const status = (
    <div
      className="order-history-status"
      role={state === 'error' || failedOrder ? 'alert' : 'status'}
      aria-live="polite"
    >
      {failedOrder && (
        <div>
          Не удалось открыть заказ №{failedOrder.id}.{' '}
          <Button
            sx={{ fontSize: 14, minHeight: 40 }}
            onClick={() => select(failedOrder.id, failedOrder.pointId)}
          >
            Повторить открытие
          </Button>
        </div>
      )}
      {state === 'loading' && !orders.length ? (
        'Загружаем заказы…'
      ) : state === 'error' ? (
        <>
          Не удалось загрузить историю заказов. Попробуйте ещё раз.{' '}
          <Button sx={{ fontSize: 14, minHeight: 40 }} onClick={retry}>
            Повторить
          </Button>
        </>
      ) : (
        state === 'ready' &&
        !orders.length &&
        'У вас пока нет оформленных заказов.'
      )}
    </div>
  );
  return (
    <>
      {mobile ? (
        <div
          className="zakazyList"
          style={
            !orders.length ? { marginBottom: '85.470085470085vw' } : undefined
          }
        >
          <div className="zakazyHead">
            <span>номер</span>
            <span>статус</span>
            <span>дата</span>
            <span>стоимость</span>
          </div>
          {status}
          {orders.map((order) => (
            <button
              key={order.pointId + ':' + order.id}
              className={
                'profile-button ' +
                (order.status === 'active' ? 'zakazyItemСol' : 'zakazyItem')
              }
              data-status={order.status}
              aria-label={'Открыть заказ ' + order.id + ', ' + order.label}
              onClick={() => select(order.id, order.pointId)}
            >
              <span>{order.id}</span>
              {order.status === 'active' ? (
                <div className="zakazyGroupСol">
                  <span>{order.label}</span>
                  <span>{money(order.sum)}</span>
                  <ArrowRightMobile />
                </div>
              ) : (
                <>
                  {order.status === 'done' ? (
                    <CheckOrderMobile />
                  ) : (
                    <DeleteOrderMobile fill="#cc0033" />
                  )}
                  <span>{shortDate(order.date)}</span>
                  <div className="zakazyGroup">
                    <span>{money(order.sum)}</span>
                    <ArrowRightMobile />
                  </div>
                </>
              )}
            </button>
          ))}
        </div>
      ) : (
        <Grid size={12} className="blockTable">
          {status}
          <Table>
            <TableHead>
              <TableRow>
                {['статус заказа', 'номер', 'дата', 'время', 'сумма', ''].map(
                  (column) => (
                    <TableCell key={column}>{column}</TableCell>
                  )
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.pointId + ':' + order.id}>
                  <TableCell>
                    <div>
                      {order.status === 'cancelled' ? (
                        <CloseIcon_old />
                      ) : order.status === 'done' ? (
                        <CheckIcon />
                      ) : (
                        <ReloadIcon />
                      )}
                      <span>{order.label}</span>
                    </div>
                  </TableCell>
                  <TableCell>{order.id}</TableCell>
                  <TableCell>{order.date}</TableCell>
                  <TableCell>{order.time}</TableCell>
                  <TableCell>{money(order.sum)}</TableCell>
                  <TableCell>
                    <button
                      className="profile-button"
                      aria-label={'Открыть заказ ' + order.id}
                      onClick={() => select(order.id, order.pointId)}
                    >
                      <span>Открыть</span>
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Grid>
      )}
    </>
  );
}

export function OrderDetails({
  mobile,
  order,
  close,
  cancel,
  repeat,
  review,
}: {
  mobile: boolean;
  order: OrderDetail;
  close: () => void;
  cancel: () => void;
  repeat: () => void;
  review?: ReactNode;
}) {
  const [visible, setVisible] = useState(!mobile);
  const { active, title, status, city, lines, progress } = order;
  const steps = order.cafe
    ? mobile
      ? pickupSteps.slice(0, 3)
      : pickupSteps
    : deliverySteps;
  const warning = order.warning && (
    <div className="header_warning_time">
      <span>
        Пожалуйста, заберите заказ в кафе до 22:00. В праздничные дни время
        получения заказа может быть увеличено до 22:30. Обращайте внимание на
        время, указанное после оформления заказа. Спасибо!
      </span>
    </div>
  );
  const action = active ? 'Отменить заказ' : 'Повторить заказ';
  const meta = (
    <>
      <SharpIcon />
      <span className="order_num">{order.id}</span>
      <CalendarIcon />
      <span>{order.dateTime}</span>
    </>
  );
  const address = visible ? (
    <span>{order.cafe ? city + ', ' + order.cafe : order.address}</span>
  ) : mobile ? (
    <div className="divGroup">
      <span>{city}</span>
      <AddrDotsModalOrderIcon className="svgGroup" aria-hidden="true" />
    </div>
  ) : (
    <span>
      <span>{city} </span>
      <AddrDotsModalOrderIcon className="long" aria-hidden="true" />
    </span>
  );
  const show = (
    <button
      type="button"
      className="profile-button svgEye"
      aria-label={visible ? 'Скрыть адрес' : 'Показать адрес'}
      onClick={() => setVisible(!visible)}
    >
      {visible ? <EyeShow_modalOrder /> : <EyeHide_modalOrder />}
    </button>
  );
  const stepsRow = order.showSteps && (
    <div
      className={
        mobile
          ? 'zakazySvgGroup' + (order.cafe ? ' pickup' : '')
          : 'header_status_icon'
      }
      aria-hidden="true"
    >
      {steps.map((Icon, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <LinearProgress
              className={progress[index] >= 0 ? 'active' : ''}
              variant={progress[index] === 0 ? 'indeterminate' : 'determinate'}
              value={progress[index] === 1 ? 100 : 0}
            />
          )}
          <div
            className={[
              mobile ? 'zakazyCircle' : '',
              progress[index] >= 0 ? 'active' : '',
            ].join(' ')}
          >
            <Icon fill="#fff" />
          </div>
        </Fragment>
      ))}
    </div>
  );
  const feedback = review && (
    <Box
      sx={
        mobile
          ? {
              mb: 2,
              mx: '5.1282051282051vw',
              '& .MuiButton-root': {
                borderRadius: 999,
                minHeight: 48,
                width: '100%',
              },
            }
          : {
              display: 'flex',
              justifyContent: 'center',
              mt: 4,
              '& .MuiButton-root': { borderRadius: 999, minWidth: 240 },
            }
      }
    >
      {review}
    </Box>
  );
  const dismiss = (
    <IconButton className="closeButton" onClick={close} aria-label="Закрыть">
      <IconClose />
    </IconButton>
  );
  if (mobile)
    return (
      <SwipeableDrawer
        anchor="bottom"
        open
        disableSwipeToOpen
        onOpen={() => {}}
        onClose={close}
        id="ZakazyModalOrder"
        className="profile-dialog"
        slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}
      >
        <div className="ContainerZakazyModalOrder">
          <button
            type="button"
            className="Line"
            aria-label="Закрыть"
            onClick={close}
          />
          <div className="zakazyLogin">
            <span>{title}</span>
          </div>
          <div className="zakazyTimeText">
            <span>{status}</span>
          </div>
          {stepsRow}
          {warning}
          <div className="zakazyDivider" />
          <div className="zakazy_dop_1">{meta}</div>
          <div className="zakazy_dop_2">
            {order.cafe ? (
              <>
                <StoreOrderMobileModal />
                <div className="pickup-address">
                  <span>
                    {city}, {order.cafe}
                  </span>
                </div>
              </>
            ) : (
              <>
                <MyAddrLocationIcon />
                {address}
                {show}
              </>
            )}
          </div>
          <div className="zakazyDivider" />
          <div className="zakazySum">
            <span>Состав заказа и стоимость:</span>
            <span>{money(order.sum)}</span>
          </div>
          {lines.map((item) => (
            <div key={item.id} className="zakazyOrder">
              <span>{item.count}</span>
              <span>{item.name}</span>
              <span>{money(item.total)}</span>
            </div>
          ))}
          {feedback}
          <Button
            className={active ? 'zakazyBTN' : 'zakazyRepeat'}
            variant={active ? 'outlined' : 'contained'}
            onClick={active ? cancel : repeat}
          >
            <span>{action}</span>
          </Button>
        </div>
      </SwipeableDrawer>
    );
  return (
    <Dialog
      open
      className="profile-dialog modalOrderPC"
      onClose={close}
      slotProps={{ paper: { 'aria-label': title } }}
    >
      <DialogContent>
        <div className="container">
          {dismiss}
          <div>
            <Grid size={12} className="header_status">
              <Typography variant="h5" component="h2">
                {title}
              </Typography>
            </Grid>
            <Grid size={12} className="header_time">
              <Typography variant="h5" component="span">
                {status}
              </Typography>
            </Grid>
            {stepsRow}
            {warning}
            <Grid size={12} className="header_addr_table">
              <div>{meta}</div>
              <div>
                <div>
                  <div>
                    <MyAddrLocationIcon />
                  </div>
                  <div className="order_city">{address}</div>
                </div>
                <div>{show}</div>
              </div>
            </Grid>
            <Grid size={12} className="header_cart_table">
              <div className="table_header">
                <span>Состав и стоимость заказа:</span>
                <span>{money(order.sum)}</span>
              </div>
              {lines.map((item) => (
                <div key={item.id}>
                  <div>
                    <span>{item.count}</span>
                    <span>{item.name}</span>
                  </div>
                  <span>{money(item.total)}</span>
                </div>
              ))}
            </Grid>
            {feedback}
            <Grid size={12} className="header_btn">
              <div>
                <button
                  className="profile-button"
                  onClick={active ? cancel : repeat}
                >
                  {action}
                </button>
              </div>
            </Grid>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
