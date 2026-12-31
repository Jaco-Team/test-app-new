import { useEffect, useState } from 'react';
import { PaymentForm } from '@stories/features/checkout/ui/payment/PaymentForm';

// Состояния страницы only_pay_page. Не загружаем внешний платёжный виджет.
export function PaymentStatus({ loading = false, token = 'demo-error' }: { loading?: boolean; token?: string | null }) {
  const [retrying, setRetrying] = useState(false);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (!retrying) return;
    const timeout = window.setTimeout(() => setRetrying(false), 1200);
    return () => window.clearTimeout(timeout);
  }, [retrying]);
  if (!token || token.length <= 8 || finished) return null;
  if (loading || retrying) return <p role="status">Загружаем форму оплаты…</p>;
  if (token !== 'demo-error') return <PaymentForm onSuccess={() => setFinished(true)} />;
  return (
    <div role="alert">
      <p>Не удалось загрузить форму оплаты. Проверьте интернет и попробуйте ещё раз.</p>
      <button type="button" onClick={() => setRetrying(true)}>Повторить</button>
    </div>
  );
}
