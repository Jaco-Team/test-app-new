import type { ReactNode } from 'react';
import { PaymentWidgetTarget } from '@/storefront/features/checkout/ui/payment/PaymentWidgetTarget';

interface PaymentStatusViewProps {
  state: 'loading' | 'ready' | 'error' | 'complete';
  onRetry: () => void;
  children?: ReactNode;
}

export function PaymentStatusView({
  state,
  onRetry,
  children,
}: PaymentStatusViewProps) {
  return (
    <>
      {state === 'loading' && <p role="status">Загружаем форму оплаты…</p>}
      {state === 'error' && (
        <div role="alert">
          <p>
            Не удалось загрузить форму оплаты. Проверьте интернет и попробуйте
            ещё раз.
          </p>
          <button type="button" onClick={onRetry}>
            Повторить
          </button>
        </div>
      )}
      <PaymentWidgetTarget>{state === 'ready' && children}</PaymentWidgetTarget>
    </>
  );
}
