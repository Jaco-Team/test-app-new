import type { ReactNode } from 'react';

// ЮKassa ищет контейнер по id. При переходе от загрузки к форме узел должен сохраниться.
export function PaymentWidgetTarget({
  inOrder = false,
  children,
}: {
  inOrder?: boolean;
  children?: ReactNode;
}) {
  return (
    <div id={inOrder ? 'payment-form-confirm' : 'payment-form'}>{children}</div>
  );
}
