import { useEffect } from 'react';
import { isValidEmail } from '@/storefront/shared/lib/email';
import { isSbpEnabled } from '@/site/shared/lib/sbpPayment';
import { sbpPayment } from '@/site/shared/lib/cartPaymentOptions';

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
  available = true,
}: {
  typeOrder: string;
  typePay: { id: string; name: string } | null;
  setTypePay: (method: typeof sbpPayment) => void;
  userId?: string | number;
  email?: string;
  token?: string;
  pointId?: string | number;
  available?: boolean;
}) {
  const id = Number(userId);
  const preselect =
    available &&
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
