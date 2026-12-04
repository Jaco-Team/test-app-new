import { useEffect, useRef } from 'react';
import sha256 from 'crypto-js/sha256';
import { api } from '@/components/api';
import { isSbpEnabled } from '@/utils/sbpPayment';

const experiment = 'sbp_priority_v1';
const pickupCash = { id: 'cash', name: 'В кафе' };
const deliveryCash = { id: 'cash', name: 'Наличными курьеру' };
const card = { id: 'online', name: 'Картой на сайте' };
const sbp = { id: 'sbp', name: 'СБП на сайте' };

function buyerVariant(id) {
  const hash = sha256(`${experiment}:${id}`).words[0] >>> 0;
  return hash < 0x80000000 ? 'control' : 'treatment';
}

export function useCartPaymentOptions({ open, typeOrder, userId, token, city, pointId }) {
  const id = Number(userId);
  const pickup = typeOrder === 'pic';
  const cardAvailable = !pickup || [103162, 17622].includes(id);
  const sbpAvailable = cardAvailable && isSbpEnabled();
  const eligible = open && sbpAvailable && token && Number.isSafeInteger(id) && id > 0;
  const variant = eligible ? buyerVariant(id) : null;
  const point = Number(pointId) || 0;
  const recorded = useRef(null);

  useEffect(() => {
    if (!variant) {
      recorded.current = null;
      return;
    }

    const key = [id, city, point].join(':');
    if (recorded.current === key) return;
    recorded.current = key;
    void api('profile', {
      type: 'save_user_actions',
      user_id: token,
      user_token: '',
      city_id: city,
      event: `${experiment}.${variant}`,
      data: String(point),
    }).catch(() => {});
  }, [variant, id, token, city, point]);

  const paymentOptions = [pickup ? pickupCash : deliveryCash];
  if (sbpAvailable && variant === 'treatment') {
    paymentOptions.push(sbp, card);
  } else {
    if (cardAvailable) paymentOptions.push(card);
    if (sbpAvailable) paymentOptions.push(sbp);
  }
  const paymentLabel = (option) => option.id === 'sbp' && variant === 'treatment'
    ? 'СБП · через приложение банка'
    : option.name;
  return { paymentOptions, paymentLabel };
}
