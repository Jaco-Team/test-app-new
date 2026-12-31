import type {
  OrderDetails,
  OrderRecord,
} from '@/site/entities/session/model/contracts';
import { nextOrderDate, orderCityTime } from '@/site/shared/lib/orderCityTime';
import type { ComponentProps } from 'react';
import type { OrderHistory } from '@stories/widgets/profile/ui/OrderViews';
export function historyRow(
  item: OrderRecord
): ComponentProps<typeof OrderHistory>['orders'][number] {
  const deleted = Number(item.is_delete) === 1;
  const done =
    Number(item.status_order_) === 6 || Number(item.type_status) === 5;
  return {
    id: Number(item.order_id),
    pointId: Number(item.point_id),
    status: deleted ? 'cancelled' : done ? 'done' : 'active',
    label: String(item.status_order ?? ''),
    date: item.date ?? '',
    time: item.time ?? '',
    sum: Number(item.sum ?? 0),
  };
}

function isOrderDelayed(order: OrderRecord, now: Date) {
  // В ответе API time_order — начало интервала предзаказа или момент оформления
  // обычного заказа. date_time_order у предзаказа — дата создания, а не выдачи.
  const preorder = Number(order.is_preorder) === 1;
  const start =
    order.time_order ||
    (!preorder && order.date_time_order) ||
    order.date ||
    order.date_time_order_new ||
    '';
  const iso = start.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/);
  const local = start.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  const date = iso?.[1] ?? (local && `${local[3]}-${local[2]}-${local[1]}`);
  if (!date && preorder) return false;

  const end = (order.max_time_order_time || order.max_time_order || '').match(
    /\b([01]\d|2[0-3]):([0-5]\d)(?::\d{2})?\s*$/
  );
  if (!end) return false;
  const time = `${end[1]}:${end[2]}`;
  const city = orderCityTime(now);
  const deadlineDate =
    date && iso?.[2] && time < iso[2]
      ? nextOrderDate(date)
      : (date ?? city.date);
  return `${city.date} ${city.time}` > `${deadlineDate} ${time}:00`;
}

function getTimeLabel(
  order: OrderRecord,
  delivery: boolean,
  status: number,
  now: Date
) {
  if (Number(order.is_delete) === 1) return 'Отменили в ' + order.del_date_time;
  if (!delivery && status === 4) return 'Ждёт в кафе, можно забирать';
  if (!(status >= 1 && status <= (delivery ? 5 : 3))) {
    return (delivery ? 'Доставили в ' : 'Отдали в ') + order.close_date_time;
  }
  const time = order.max_time_order ?? '';
  if (isOrderDelayed(order, now)) {
    return 'Ваш заказ задерживается, но мы делаем всё возможное, чтобы вы скорее его получили. Благодарим за ожидание!';
  }
  return (
    (delivery ? 'Доставим ' : 'Будет готов ') +
    (Number(order.is_preorder) === 1 ? '' : 'до ') +
    time
  );
}

export function detailView(
  { order, order_items }: OrderDetails,
  mobile: boolean,
  now = new Date()
) {
  if (!order) return null;
  const delivery = Number(order.type_order_) === 1;
  const status = Number(order.status_order);
  const active = Number(order.is_delete) === 0 && status >= 1 && status <= 5;
  const city = order.city_name ?? '';
  // Сервер возвращает стоимость строки уже с учётом количества.
  const lines = (order_items ?? []).map((item, index) => ({
    id: String(index),
    name: item.name ?? '',
    count: Number(item.count ?? 0),
    total: Number(item.price ?? 0),
  }));
  if (delivery)
    lines.push({
      id: 'delivery',
      name: 'Доставка',
      count: 1,
      total: Number(order.sum_div ?? 0),
    });
  return {
    id: Number(order.order_id),
    title: ('Заказ ' + (order.this_status_order ?? '')).trim(),
    active,
    status: getTimeLabel(order, delivery, status, now),
    dateTime: order.date_time_order_new ?? '',
    city,
    address: [city, order.street, order.home, order.kv && 'кв. ' + order.kv]
      .filter(Boolean)
      .join(', '),
    cafe: delivery ? undefined : order.point_name,
    warning:
      active &&
      !delivery &&
      Number(order.max_time_order_time?.split(':')[0]) >= 21,
    showSteps: !mobile || (active && status !== 1),
    progress: [1, 2, 3, 4].map((index) =>
      Number(order.types?.['type' + index] ?? -1)
    ),
    sum: Number(order.sum_order ?? 0),
    lines,
  };
}
