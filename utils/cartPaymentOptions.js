import { isSbpEnabled } from '@/utils/sbpPayment';

const pickupCash = { id: 'cash', name: 'В кафе' };
const deliveryCash = { id: 'cash', name: 'Наличными курьеру' };
const card = { id: 'online', name: 'Картой на сайте' };
export const sbpPayment = { id: 'sbp', name: 'СБП на сайте' };

function paymentLabel(option) {
  return option.id === 'sbp' ? 'СБП · через приложение банка' : option.name;
}

// По итогам теста sbp_priority_v1 СБП стоит выше карты у всех покупателей.
export function cartPaymentOptions({ typeOrder, userId }) {
  const pickup = typeOrder === 'pic';
  const cardAvailable = !pickup || [103162, 17622].includes(Number(userId));
  const paymentOptions = [pickup ? pickupCash : deliveryCash];
  if (cardAvailable && isSbpEnabled()) paymentOptions.push(sbpPayment);
  if (cardAvailable) paymentOptions.push(card);
  return { paymentOptions, paymentLabel };
}
