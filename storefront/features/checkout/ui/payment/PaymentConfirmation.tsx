import type { ReactNode } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';
import { PaymentWidgetTarget } from './PaymentWidgetTarget';

interface PaidOrderStatusProps {
  orderId: string | number;
  message: string;
  onRetry?: () => void;
}

export function PaidOrderStatusView({
  orderId,
  message,
  onRetry,
}: PaidOrderStatusProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ fontSize: 14, lineHeight: 1.45, overflowWrap: 'anywhere' }}
    >
      <div>
        Заказ №{orderId}. {message}
      </div>
      {onRetry && (
        <Button onClick={onRetry} sx={{ fontSize: 14, mt: 1, minHeight: 40 }}>
          Проверить ещё раз
        </Button>
      )}
    </div>
  );
}

interface CardPaymentProps {
  state: 'idle' | 'loading' | 'ready' | 'error' | 'confirming' | 'complete';
  confirmation?: ReactNode;
  onRetry?: () => void;
  onHosted?: () => void;
  children?: ReactNode;
}

export function CardPayment({
  state,
  confirmation,
  onRetry,
  onHosted,
  children,
}: CardPaymentProps) {
  return (
    <>
      <div className="ContainerCart" style={{ width: '100%' }}>
        <div className="Line" />
        <PaymentWidgetTarget inOrder>{children}</PaymentWidgetTarget>
      </div>
      {confirmation || (
        <div role="status" aria-live="polite">
          {state === 'loading' && 'Загружаем форму оплаты…'}
          {state === 'error' && (
            <div className="cardPaymentFallback">
              <p>
                Не удалось открыть форму оплаты.
                {onHosted &&
                  ' Можно оплатить заказ на защищённой странице ЮKassa.'}
              </p>
              {onHosted && (
                <button type="button" className="confirmBTN" onClick={onHosted}>
                  Оплатить на сайте ЮKassa
                </button>
              )}
              {onRetry && (
                <button
                  type="button"
                  className={
                    onHosted
                      ? 'confirmBTN cardPaymentFallback__secondary'
                      : 'confirmBTN'
                  }
                  onClick={onRetry}
                >
                  Повторить загрузку формы оплаты
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

interface SbpPaymentProps {
  state:
    | 'idle'
    | 'ready'
    | 'pending'
    | 'processing'
    | 'canceled'
    | 'error'
    | 'succeeded';
  onPay?: () => void;
}

export function SbpPayment({ state, onPay }: SbpPaymentProps) {
  return (
    <div className="sbpPaymentAction" role="status" aria-live="polite">
      {state === 'processing' || state === 'succeeded'
        ? 'Банк подтвердил платёж. Ожидаем подтверждения заказа.'
        : state === 'canceled' || state === 'error'
          ? 'Не удалось открыть оплату СБП. Для новой попытки оформите заказ заново.'
          : state === 'pending'
            ? 'Ожидаем подтверждения в приложении банка…'
            : 'Проверьте заказ и перейдите к оплате через СБП.'}
      {state === 'ready' && onPay && (
        <button type="button" className="confirmBTN" onClick={onPay}>
          Оплатить СБП
        </button>
      )}
    </div>
  );
}
