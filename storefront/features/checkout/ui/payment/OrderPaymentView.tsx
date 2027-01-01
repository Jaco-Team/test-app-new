import type { ReactNode } from 'react';
import { Button, DialogContent } from '@/storefront/shared/ui/PageMaterial';
import { PaymentDialog } from './PaymentDialog';

const messages = {
  loading: 'Проверяем доступность формы оплаты…',
  creating: 'Готовим оплату…',
  checking_order: 'Проверяем заказ…',
  error: 'Форма оплаты не загрузилась. Попробуйте загрузить её ещё раз.',
  storage_error:
    'Не удалось безопасно подготовить переход к оплате. Попробуйте загрузить форму ещё раз или выберите другой способ оплаты.',
  existing: 'Оплата текущего заказа подготовлена.',
  uncertain:
    'Ответ о создании заказа не получен. Чтобы не создать повторный заказ, проверьте историю.',
  rejected: 'Проверьте данные заказа и попробуйте ещё раз.',
};

export type PreflightStep = keyof typeof messages;
interface OrderPaymentProps {
  open: boolean;
  mobile: boolean;
  step?: PreflightStep;
  message?: string;
  busy: boolean;
  checking?: boolean;
  onRetry?: () => void;
  onHosted?: () => void;
  onRedirect?: () => void;
  onVerify?: () => void;
  onVerifyAttempt?: () => void;
  onHistory?: () => void;
  onClose: () => void;
  closeLabel?: string;
  children?: ReactNode;
}

export function OrderPaymentView({
  open,
  mobile,
  step,
  message,
  busy,
  checking,
  onRetry,
  onHosted,
  onRedirect,
  onVerify,
  onVerifyAttempt,
  onHistory,
  onClose,
  closeLabel = 'Вернуться к заказу',
  children,
}: OrderPaymentProps) {
  const text =
    step === 'error' && onHosted
      ? 'Форма оплаты не загрузилась. Можно оплатить заказ на защищённой странице ЮKassa или попробовать загрузить форму ещё раз.'
      : message || (step && messages[step]);
  const action = (
    label: string,
    click?: () => void,
    variant: 'contained' | 'outlined' | 'text' = 'outlined',
    disabled = false
  ) =>
    click && (
      <Button
        fullWidth
        variant={variant}
        disabled={disabled}
        sx={{ mt: 1, minHeight: 44 }}
        onClick={() => click()}
      >
        {label}
      </Button>
    );

  return (
    <PaymentDialog open={open} mobile={mobile} busy={busy} onClose={onClose}>
      <DialogContent sx={{ p: { xs: 2.5, sm: 3 }, overflowWrap: 'anywhere' }}>
        <h2>
          {step === 'checking_order' || step === 'uncertain'
            ? 'Проверка заказа'
            : 'Оплата заказа'}
        </h2>
        {text && (
          <div role="status" aria-live="polite" aria-busy={busy}>
            <p>{text}</p>
          </div>
        )}
        {children}
        {(step === 'error' || step === 'storage_error') &&
          action('Повторить загрузку формы оплаты', onRetry)}
        {step === 'error' &&
          action('Оплатить на сайте ЮKassa', onHosted, 'contained')}
        {step === 'existing' && (
          <>
            {action('Открыть оплату на сайте ЮKassa', onRedirect, 'contained')}
            {action('Проверить заказ', onVerify, 'outlined', checking)}
          </>
        )}
        {step === 'uncertain' && (
          <>
            {action('Проверить заказ', onVerifyAttempt, 'contained')}
            {action('Проверить историю заказов', onHistory)}
          </>
        )}
        {action(closeLabel, onClose, 'text', busy)}
      </DialogContent>
    </PaymentDialog>
  );
}
