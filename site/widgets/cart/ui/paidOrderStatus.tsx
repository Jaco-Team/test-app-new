import { PaidOrderStatusView } from '@/storefront/features/checkout/ui/payment/PaymentConfirmation';
import { useCartStore } from '@/site/entities/session';

export default function PaidOrderStatus() {
  const [state, message, pending, retry] = useCartStore((store) => [
    store.paidConfirmationState,
    store.paidConfirmationMessage,
    store.pendingPaidOrder,
    store.startPaidConfirmation,
  ]);
  if (!pending || state === 'idle') return null;
  return (
    <PaidOrderStatusView
      orderId={pending.orderId}
      message={message}
      onRetry={state === 'timeout' ? () => retry({ retry: true }) : undefined}
    />
  );
}
