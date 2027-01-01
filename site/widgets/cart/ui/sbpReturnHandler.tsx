import { lazy, Suspense } from 'react';
import { usePaymentReturn } from '@/site/features/payment/model/usePaymentReturn';
import PaidOrderStatus from './paidOrderStatus';

// Статус проверяем сразу, интерфейс уведомления нужен только при возврате из банка.
const PaymentReturnNoticeView = lazy(async () => ({
  default: (
    await import('@/storefront/features/checkout/ui/payment/PaymentReturnNoticeView')
  ).PaymentReturnNoticeView,
}));

export default function SbpReturnHandler({ city }: { city: string }) {
  const payment = usePaymentReturn(city);
  if (!payment) return null;
  const { notice, ...props } = payment;
  return (
    <Suspense fallback={null}>
      <PaymentReturnNoticeView {...props}>
        {notice ? notice.text : <PaidOrderStatus />}
      </PaymentReturnNoticeView>
    </Suspense>
  );
}
