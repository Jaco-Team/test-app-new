import type { ComponentProps } from 'react';
import { ReceiptEmailView } from '@/storefront/features/checkout/ui/home-fields/ReceiptEmailView';
import './ReceiptEmail.scss';

export function ReceiptEmail(props: ComponentProps<typeof ReceiptEmailView>) {
  return <ReceiptEmailView {...props} className="home-receipt-email" />;
}
