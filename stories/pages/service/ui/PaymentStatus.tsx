import { PaymentStatusView } from '@/storefront/pages/service/ui/PaymentStatusView';
import { useEffect, useState } from 'react';
import { PaymentForm } from '@stories/features/checkout/ui/payment/PaymentForm';

// Состояния страницы only_pay_page. Не загружаем внешний платёжный виджет.
export function PaymentStatus({
  loading = false,
  token = 'demo-error',
}: {
  loading?: boolean;
  token?: string | null;
}) {
  const [retrying, setRetrying] = useState(false);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (!retrying) return;
    const timeout = window.setTimeout(() => setRetrying(false), 1200);
    return () => window.clearTimeout(timeout);
  }, [retrying]);
  if (!token || token.length <= 8 || finished) return null;
  const state =
    loading || retrying
      ? 'loading'
      : token === 'demo-error'
        ? 'error'
        : 'ready';
  return (
    <PaymentStatusView state={state} onRetry={() => setRetrying(true)}>
      <PaymentForm onSuccess={() => setFinished(true)} />
    </PaymentStatusView>
  );
}
