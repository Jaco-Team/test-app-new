import { isSbpEnabled } from '@/site/shared/lib/sbpPayment';
import { orderCityTime } from '@/site/shared/lib/orderCityTime';
import type { OrderTime } from '@/site/shared/api/models';

type PaymentContext = { typeOrder: string; userId?: string | number };
type PaymentChoice = PaymentContext & { paymentId?: string };

function hasPickupOnlineAccess(userId: PaymentContext['userId']) {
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
export function cartPaymentOptions({ typeOrder, userId }: PaymentContext) {
  const pickup = typeOrder === 'pic';
  const cardAvailable = !pickup || hasPickupOnlineAccess(userId);
  const paymentOptions = [pickup ? pickupCash : deliveryCash];
  if (cardAvailable && isSbpEnabled()) paymentOptions.push(sbpPayment);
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

// Проверка до создания заказа. Итог по тарифу зоны и права на исключения
// окончательно определяет сервер. Уже созданные платежи сюда не попадают.
export function newOrderPaymentError(order: OrderPayment) {
  if (!isCartPaymentAvailable(order)) {
    return 'Этот способ оплаты больше недоступен. Выберите другой способ оплаты.';
  }
  const { schedule, typeOrder, paymentId, userId } = order;
  if (
    schedule?.date &&
    Number(schedule.id) !== -1 &&
    schedule.name !== 'В ближайшее время'
  ) {
    const today = orderCityTime().date;
    if (schedule.date < today)
      return 'Дата заказа уже прошла. Выберите новую дату и время.';
    // У служебных профилей есть серверные исключения. Не переносим номера телефонов в браузер.
    if (
      typeOrder === 'dev' &&
      paymentId !== 'cash' &&
      schedule.date > today &&
      Number(userId) > 0 &&
      !hasPickupOnlineAccess(userId)
    ) {
      return 'Оплатить доставку онлайн можно только на сегодня. Выберите сегодняшнюю дату или оплату наличными.';
    }
  }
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
