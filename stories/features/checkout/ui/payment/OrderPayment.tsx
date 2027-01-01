import { useEffect, useState } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';
import { PaymentForm } from './PaymentForm';
import {
  OrderPaymentView,
  type PreflightStep,
} from '@/storefront/features/checkout/ui/payment/OrderPaymentView';
import {
  CardPayment,
  PaidOrderStatusView,
  SbpPayment,
} from '@/storefront/features/checkout/ui/payment/PaymentConfirmation';

const outcomes = {
  checking: 'Проверяем оплату и подтверждаем заказ…',
  confirmed: 'Оплата подтверждена. Заказ оформлен.',
  cancelled: 'Оплата отменена. Для новой попытки оформите заказ заново.',
  timeout:
    'Пока не удалось подтвердить заказ. Проверьте ещё раз — повторно оплачивать его не нужно.',
};
export type PaymentStep =
  | Exclude<PreflightStep, 'storage_error'>
  | 'storage'
  | 'form'
  | 'sbp'
  | 'bank'
  | keyof typeof outcomes;
const transitions: Partial<Record<PaymentStep, PaymentStep>> = {
  loading: 'creating',
  creating: 'form',
  checking: 'confirmed',
};

// Воспроизводим переходы cardPaymentPreflight, confirmForm и paidOrderStatus на локальных ответах.
export function OrderPayment({
  mobile,
  start,
  orderId,
  onBack,
  onFinish,
  onHistory,
  preview,
}: {
  mobile: boolean;
  start: PaymentStep;
  orderId: number;
  onBack: () => void;
  onFinish: () => void;
  onHistory?: () => void;
  preview?: boolean;
}) {
  const [step, setStep] = useState(start);
  const [paused, setPaused] = useState(!!preview && !!transitions[start]);
  const next = transitions[step];
  useEffect(() => {
    if (!next || paused) return;
    const timer = window.setTimeout(() => setStep(next), 800);
    return () => window.clearTimeout(timer);
  }, [next, paused]);
  const busy = !!next && !paused;
  const preflight =
    step === 'storage'
      ? 'storage_error'
      : step === 'form' ||
          step === 'sbp' ||
          step === 'bank' ||
          step === 'checking' ||
          step === 'timeout' ||
          step === 'cancelled' ||
          step === 'confirmed'
        ? undefined
        : step;
  return (
    <OrderPaymentView
      open
      mobile={mobile}
      step={preflight}
      busy={busy}
      onClose={step === 'confirmed' ? onFinish : onBack}
      closeLabel={step === 'confirmed' ? 'Готово' : undefined}
      onRetry={() => setStep('loading')}
      onHosted={() => setStep('existing')}
      onRedirect={() => setStep('form')}
      onVerify={() => setStep('checking')}
      onHistory={onHistory}
    >
      {paused && (
        <Button fullWidth onClick={() => setPaused(false)}>
          Продолжить проверку
        </Button>
      )}
      {step === 'form' && (
        <CardPayment state="ready">
          <PaymentForm
            onSuccess={() => setStep('checking')}
            onCancel={() => setStep('cancelled')}
          />
        </CardPayment>
      )}
      {(step === 'sbp' || step === 'bank') && (
        <SbpPayment
          state={step === 'sbp' ? 'ready' : 'pending'}
          onPay={() => setStep('bank')}
        />
      )}
      {step === 'bank' && (
        <>
          <Button fullWidth onClick={() => setStep('checking')}>
            Проверить заказ
          </Button>
          <Button fullWidth onClick={() => setStep('cancelled')}>
            Отменить оплату
          </Button>
        </>
      )}
      {step in outcomes && (
        <PaidOrderStatusView
          orderId={orderId}
          message={outcomes[step as keyof typeof outcomes]}
          onRetry={step === 'timeout' ? () => setStep('checking') : undefined}
        />
      )}
    </OrderPaymentView>
  );
}
