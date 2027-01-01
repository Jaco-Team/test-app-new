import { useRouter } from 'next/router';
import { OrderPaymentView } from '@/storefront/features/checkout/ui/payment/OrderPaymentView';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useCartStore, useCitiesStore } from '@/site/entities/session';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import PaidOrderStatus from './paidOrderStatus';

export default function CardPaymentPreflight({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.mobileMax}px)`);
  const city = useCitiesStore((state) => state.thisCity);
  const [
    state,
    failures,
    retry,
    hosted,
    url,
    redirect,
    verify,
    verifyAttempt,
    confirmation,
    message,
  ] = useCartStore((value) => [
    value.cardPreflightState,
    value.cardScriptFailures,
    value.cardPreflightRetry,
    value.cardPreflightHosted,
    value.cardHostedUrl,
    value.startHostedCardRedirect,
    value.startPaidConfirmation,
    value.orderAttemptRetry,
    value.paidConfirmationState,
    value.cardPreflightMessage,
  ]);
  if (state === 'idle') return null;
  const busy =
    state === 'loading' || state === 'creating' || state === 'checking_order';
  const existing = state === 'existing' || state === 'hosted';
  return (
    <OrderPaymentView
      open={open}
      mobile={mobile}
      busy={busy}
      step={existing ? 'existing' : state}
      message={
        existing || state === 'uncertain' || state === 'rejected'
          ? message
          : undefined
      }
      checking={confirmation === 'checking'}
      onRetry={retry ?? undefined}
      onHosted={failures >= 1 ? (hosted ?? undefined) : undefined}
      onRedirect={url ? redirect : undefined}
      onVerify={() => verify({ retry: true })}
      onVerifyAttempt={verifyAttempt ?? undefined}
      onHistory={() => {
        onClose();
        void router.push(`/${city}/zakazy`);
      }}
      onClose={onClose}
    >
      {existing && <PaidOrderStatus />}
    </OrderPaymentView>
  );
}
