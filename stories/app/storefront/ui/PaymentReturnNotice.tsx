import { useState } from 'react';
import { PaymentReturnNoticeView } from '@/storefront/features/checkout/ui/payment/PaymentReturnNoticeView';

// site/widgets/cart/ui/sbpReturnHandler.tsx. Параметры возврата сохраняют маршрут до входа.
// Ссылка не подтверждает оплату, реальных запросов к банку и проверок статуса здесь нет.
export function PaymentReturnNotice({ signedIn }: { signedIn: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <PaymentReturnNoticeView
      signedIn={signedIn}
      onClose={() => setDismissed(true)}
    />
  );
}
