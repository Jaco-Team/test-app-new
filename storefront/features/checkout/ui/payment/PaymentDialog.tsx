import type { ReactNode } from 'react';
import { Dialog, SwipeableDrawer } from '@/storefront/shared/ui/PageMaterial';

interface PaymentDialogProps {
  open: boolean;
  mobile: boolean;
  busy?: boolean;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

const title = 'Оплата заказа';

export function PaymentDialog({
  open,
  mobile,
  busy,
  onClose,
  className,
  children,
}: PaymentDialogProps) {
  if (mobile) {
    return (
      <SwipeableDrawer
        open={open}
        anchor="bottom"
        disableSwipeToOpen
        className={className}
        onOpen={() => {}}
        onClose={busy ? () => {} : onClose}
        disableDiscovery
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': title,
            sx: { maxHeight: '90dvh', borderRadius: '16px 16px 0 0' },
          },
        }}
      >
        {children}
      </SwipeableDrawer>
    );
  }
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      className={className}
      maxWidth="sm"
      slotProps={{
        paper: {
          'aria-label': title,
          sx: {
            m: 2,
            width: 'calc(100% - 32px)',
            maxWidth: { sm: 520, lg: 560 },
            borderRadius: 3,
          },
        },
      }}
    >
      {children}
    </Dialog>
  );
}
