import { isSbpEnabled } from '@/storefront/shared/lib/sbpEnabled';
import { orderCityTime } from '@/storefront/shared/lib/orderCityTime';
import type {
  CheckoutPolicy,
  OrderTime,
} from '@/storefront/shared/model/checkout';

type PaymentContext = {
  typeOrder: string;
  userId?: string | number;
  policy?: CheckoutPolicy;
  schedule?: OrderTime | null;
};
type PaymentChoice = PaymentContext & { paymentId?: string };

// Для ответа старой версии API, пока обе части обновляются независимо.
function legacyAccess(userId: PaymentContext['userId']) {
  return [103162, 17622].includes(Number(userId));
}

const pickupCash = { id: 'cash', name: 'В кафе' };
const deliveryCash = { id: 'cash', name: 'Наличными курьеру' };
const card = { id: 'online', name: 'Картой на сайте' };
export const sbpPayment = { id: 'sbp', name: 'СБП на сайте' };

function paymentLabel(option: { id: string; name: string }) {
  return option.id === 'sbp' ? 'СБП · через приложение банка' : option.name;
}

// По итогам теста sbp_priority_v1 СБП стоит выше карты у всех покупателей.
export function cartPaymentOptions({
  typeOrder,
  userId,
  policy,
  schedule,
}: PaymentContext) {
  const pickup = typeOrder === 'pic';
  const future =
    schedule?.date &&
    Number(schedule.id) !== -1 &&
    schedule.name !== 'В ближайшее время' &&
    schedule.date > orderCityTime().date;
  const cardAvailable = pickup
    ? (policy?.pickup_online ?? legacyAccess(userId))
    : !future || !policy || policy.preorder_online;
  const paymentOptions = [pickup ? pickupCash : deliveryCash];
  if (cardAvailable && policy?.sbp !== false && isSbpEnabled())
    paymentOptions.push(sbpPayment);
  if (cardAvailable) paymentOptions.push(card);
  return { paymentOptions, paymentLabel };
}

export function isCartPaymentAvailable(choice: PaymentChoice) {
  return cartPaymentOptions(choice).paymentOptions.some(
    (option) => option.id === choice.paymentId
  );
}

type OrderPayment = PaymentChoice & {
  city: string;
  schedule: OrderTime | null;
  amount: number;
  deliveryFee?: number;
};

// Время предварительного заказа задаётся по местному времени кафе.
export function scheduleError(
  schedule?: OrderTime | null,
  now = orderCityTime()
) {
  if (
    !schedule?.date ||
    Number(schedule.id) === -1 ||
    schedule.name === 'В ближайшее время'
  )
    return;
  if (schedule.date < now.date)
    return 'Дата заказа уже прошла. Выберите новую дату и время.';
  const slot = String(schedule.id ?? '');
  if (
    schedule.date === now.date &&
    /^\d{2}:\d{2}$/.test(slot) &&
    slot < now.time.slice(0, 5)
  )
    return 'Время заказа уже прошло. Выберите новое время.';
}

// Проверка до создания заказа. Итог по тарифу зоны и права на исключения
// окончательно определяет сервер. Уже созданные платежи сюда не попадают.
export function newOrderPaymentError(order: OrderPayment) {
  const { schedule, typeOrder, paymentId, userId } = order;
  if (
    schedule?.date &&
    Number(schedule.id) !== -1 &&
    schedule.name !== 'В ближайшее время'
  ) {
    const now = orderCityTime();
    const error = scheduleError(schedule, now);
    if (error) return error;
    // У служебных профилей есть серверные исключения. Не переносим номера телефонов в браузер.
    if (
      typeOrder === 'dev' &&
      paymentId !== 'cash' &&
      schedule.date > now.date &&
      !(
        order.policy?.preorder_online ??
        (!Number(userId) || legacyAccess(userId))
      )
    ) {
      return 'Оплатить доставку онлайн можно только на сегодня. Выберите сегодняшнюю дату или оплату наличными.';
    }
  }
  if (!isCartPaymentAvailable(order)) {
    return 'Этот способ оплаты больше недоступен. Выберите другой способ оплаты.';
  }
  // Порог наличных в новом API определяется по серверным ценам и тарифу зоны.
  if (order.policy) return null;
  if (paymentId !== 'cash' || !Number.isFinite(order.amount)) return null;

  // В create_order_pre граница считается после скидки на блюда, но до
  // применения бесплатной доставки. Стоимость услуг для самовывоза равна нулю.
  const tariff = typeOrder === 'dev' ? Number(order.deliveryFee) : 0;
  const fee = Number.isFinite(tariff) && tariff > 0 ? Math.trunc(tariff) : 0;
  if (Math.trunc(order.amount) + fee < 7000) return null;
  if (typeOrder === 'dev') {
    return 'При сумме заказа с учётом тарифа доставки от 7 000 ₽ нужна безналичная оплата. Выберите другой способ оплаты или измените заказ.';
  }
  const phone =
    order.city === 'samara' ? '+7 (846) 300-46-53' : '+7 (8482) 90-30-52';
  return `Для самовывоза с оплатой в кафе от 7 000 ₽ оформите заказ через поддержку по телефону ${phone}.`;
}
