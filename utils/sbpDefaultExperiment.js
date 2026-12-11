import { useEffect } from 'react';
import sha256 from 'crypto-js/sha256';
import { api } from '@/components/api';
import { isValidEmail } from '@/utils/email';
import { isSbpEnabled } from '@/utils/sbpPayment';
import { sbpPayment } from '@/utils/cartPaymentOptions';

const experiment = 'sbp_default_v1';
const recorded = new Set();

export function sbpDefaultVariant(id) {
  const hash = sha256(`${experiment}:${id}`).words[0] >>> 0;
  return hash < 0x80000000 ? 'control' : 'treatment';
}

// Тест: при доставке с выбранным адресом, если способ оплаты ещё не выбран, в тестовой группе заранее ставится СБП.
// Участвуют вошедшие клиенты с почтой: без неё онлайн-оплата сначала просит ввести почту.
export function useSbpDefaultPayment({
  typeOrder,
  typePay,
  setTypePay,
  userId,
  email,
  token,
  city,
  pointId,
}) {
  const id = Number(userId);
  const point = Number(pointId) || 0;
  const eligible =
    typeOrder === 'dev' &&
    !typePay &&
    point > 0 &&
    isSbpEnabled() &&
    Boolean(token) &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    isValidEmail(email);
  const variant = eligible ? sbpDefaultVariant(id) : null;

  useEffect(() => {
    if (!variant) return;
    const key = `${id}:${city}`;
    if (!recorded.has(key)) {
      recorded.add(key);
      void api('profile', {
        type: 'save_user_actions',
        user_id: token,
        user_token: '',
        city_id: city,
        event: `${experiment}.${variant}`,
        data: String(point),
      }).catch(() => {});
    }
    if (variant === 'treatment') setTypePay(sbpPayment);
  }, [variant, id, token, city, point, setTypePay]);
}
