import { useEffect } from 'react';
import { isValidEmail } from '@/utils/email';
import { isSbpEnabled } from '@/utils/sbpPayment';
import { sbpPayment } from '@/utils/cartPaymentOptions';

// По итогам теста sbp_default_v1: при доставке с выбранным адресом, если способ оплаты ещё не выбран, заранее ставится СБП.
// Только для вошедших клиентов с почтой: без неё онлайн-оплата сначала просит ввести почту.
export function useSbpDefaultPayment({
  typeOrder,
  typePay,
  setTypePay,
  userId,
  email,
  token,
  pointId,
}) {
  const id = Number(userId);
  const preselect =
    typeOrder === 'dev' &&
    !typePay &&
    Number(pointId) > 0 &&
    isSbpEnabled() &&
    Boolean(token) &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    isValidEmail(email);

  useEffect(() => {
    if (preselect) setTypePay(sbpPayment);
  }, [preselect, setTypePay]);
}
