import { useEffect, useState } from 'react';
import { Button, Dialog, DialogContent, Drawer } from '@mui/material';
import { PaymentForm } from './PaymentForm';

const messages = {
  loading: 'Проверяем доступность формы оплаты…',
  creating: 'Готовим оплату…',
  error: 'Форма оплаты не загрузилась. Можно оплатить заказ на защищённой странице ЮKassa или попробовать загрузить форму ещё раз.',
  storage: 'Не удалось безопасно подготовить переход к оплате. Попробуйте загрузить форму ещё раз или выберите другой способ оплаты.',
  existing: 'Оплата текущего заказа подготовлена.',
  uncertain: 'Ответ о создании заказа не получен. Чтобы не создать повторный заказ, проверьте историю.',
  rejected: 'Проверьте данные заказа и попробуйте ещё раз.',
  form: '',
  sbp: 'Проверьте заказ и перейдите к оплате через СБП.',
  bank: 'Ожидаем подтверждения в приложении банка…',
  checking: 'Проверяем оплату и подтверждаем заказ…',
  confirmed: 'Оплата подтверждена. Заказ оформлен.',
  cancelled: 'Оплата отменена. Для новой попытки оформите заказ заново.',
  timeout: 'Пока не удалось подтвердить заказ. Проверьте ещё раз — повторно оплачивать его не нужно.',
};
export type PaymentStep = keyof typeof messages;
const transitions: Partial<Record<PaymentStep, PaymentStep>> = {
  loading: 'creating', creating: 'form', checking: 'confirmed',
};

// Воспроизводим переходы cardPaymentPreflight, confirmForm и paidOrderStatus на локальных ответах.
export function OrderPayment({ mobile, start, orderId, onBack, onFinish, onHistory, preview }: {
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
  const result = ['checking', 'confirmed', 'timeout', 'cancelled'].includes(step);
  const close = step === 'confirmed' ? onFinish : onBack;
  const action = (label: string, click: () => void, variant: 'contained' | 'outlined' | 'text' = 'outlined') =>
    <Button fullWidth variant={variant} sx={{ mt: 1, minHeight: 44 }} onClick={click}>{label}</Button>;
  const content = (
    <DialogContent sx={{ p: { xs: 2.5, sm: 3 }, overflowWrap: 'anywhere' }}>
      <h2>Оплата заказа</h2>
      <div role="status" aria-busy={busy}>
        {messages[step] && <p>{result && 'Заказ №' + orderId + '. '}{messages[step]}</p>}
      </div>
      {paused && action('Продолжить проверку', () => setPaused(false))}
      {step === 'form' && <PaymentForm onSuccess={() => setStep('checking')} onCancel={() => setStep('cancelled')} />}
      {(step === 'error' || step === 'storage') && action('Повторить загрузку формы оплаты', () => setStep('loading'))}
      {step === 'error' && action('Оплатить на сайте ЮKassa', () => setStep('existing'), 'contained')}
      {step === 'existing' && <>
        {action('Открыть оплату на сайте ЮKassa', () => setStep('form'), 'contained')}
        {action('Проверить заказ', () => setStep('checking'))}
      </>}
      {step === 'uncertain' && onHistory && action('Проверить историю заказов', onHistory)}
      {step === 'sbp' && action('Оплатить СБП', () => setStep('bank'), 'contained')}
      {step === 'bank' && <>
        {action('Проверить заказ', () => setStep('checking'))}
        {action('Отменить оплату', () => setStep('cancelled'), 'text')}
      </>}
      {step === 'timeout' && action('Проверить ещё раз', () => setStep('checking'))}
      {!busy && action(step === 'confirmed' ? 'Готово' : 'Вернуться к заказу', close, 'text')}
    </DialogContent>
  );
  return mobile ? (
    <Drawer anchor="bottom" open onClose={busy ? undefined : close} slotProps={{
      paper: { role: 'dialog', 'aria-label': 'Оплата заказа', sx: { maxHeight: '90dvh', borderRadius: '16px 16px 0 0' } },
    }}>{content}</Drawer>
  ) : (
    <Dialog open onClose={busy ? undefined : close} fullWidth maxWidth="xs"
      slotProps={{ paper: { 'aria-label': 'Оплата заказа' } }}>{content}</Dialog>
  );
}
