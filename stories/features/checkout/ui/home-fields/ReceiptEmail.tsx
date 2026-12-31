import type { ComponentProps } from 'react';
import { ReceiptEmailView } from './ReceiptEmailView';
import './ReceiptEmail.scss';

export function ReceiptEmail(props: ComponentProps<typeof ReceiptEmailView>) {
  return <ReceiptEmailView {...props} className="home-receipt-email" />;
}
