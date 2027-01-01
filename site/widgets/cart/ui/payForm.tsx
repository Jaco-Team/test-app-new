import { useCartStore } from '@/site/entities/session';
import useMediaQuery from '@mui/material/useMediaQuery';

import { PaymentDialog } from '@/storefront/features/checkout/ui/payment/PaymentDialog';
import { PaymentWidgetTarget } from '@/storefront/features/checkout/ui/payment/PaymentWidgetTarget';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';

import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import { roboto } from '@/storefront/shared/ui/Font';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';

export default function PayForm() {
  const isMobilePayForm = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );
  const [openPayForm, setPayForm, openConfirmForm] = useCartStore((state) => [
    state.openPayForm,
    state.setPayForm,
    state.openConfirmForm,
  ]);

  if (!openPayForm || openConfirmForm) {
    return null;
  }

  const close = () => setPayForm(false);
  return (
    <PaymentDialog
      open
      mobile={isMobilePayForm}
      onClose={close}
      className={
        (isMobilePayForm ? 'cartPayFromMobile ' : 'cartPayFromPC ') +
        roboto.variable
      }
    >
      <DialogContent>
        {!isMobilePayForm && (
          <IconButton className="iconBTN" aria-label="Закрыть" onClick={close}>
            <IconClose />
          </IconButton>
        )}
        <div className="ContainerCart">
          {isMobilePayForm && <div className="Line" />}
          <PaymentWidgetTarget />
        </div>
      </DialogContent>
    </PaymentDialog>
  );
}
