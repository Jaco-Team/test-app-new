import { useState } from 'react';
import { Alert } from '@mui/material';

// modules/cart/sbpReturnHandler.js. Параметры возврата сохраняют маршрут до входа.
// Ссылка не подтверждает оплату, реальных запросов к банку и проверок статуса здесь нет.
export function PaymentReturnNotice({ signedIn }: { signedIn: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <Alert severity="info" variant="outlined" icon={false} role="status"
      onClose={() => setDismissed(true)} closeText="Закрыть уведомление"
      sx={{
        position: 'fixed', zIndex: 1100, top: 112, left: '50%', transform: 'translateX(-50%)',
        width: 'min(560px, calc(100vw - 32px))', boxSizing: 'border-box', px: 2, py: 1.5,
        alignItems: 'center', border: '1px solid #e5e7eb', borderRadius: '14px', bgcolor: '#fff',
        color: '#30343a', boxShadow: '0 12px 36px rgba(24, 29, 35, 0.18)',
        fontFamily: 'var(--inter-font)', fontSize: 14, lineHeight: 1.45,
        '& .MuiAlert-message': { flex: 1, minWidth: 0, py: 0 },
        '& .MuiAlert-action': { alignItems: 'center', p: 0, ml: 1 },
        '& .MuiIconButton-root': { width: 34, height: 34, color: '#5c626a' },
        '@media (min-width: 668px) and (max-width: 990px)': {
          top: 96, width: 'min(520px, calc(100vw - 32px))',
        },
        '@media (max-width: 667px)': {
          top: 'calc(76px + env(safe-area-inset-top, 0px))',
          width: 'calc(100vw - 24px)', px: 1.5, py: 1.25, borderRadius: '12px',
        },
      }}>
      {signedIn ? 'Вы вернулись с оплаты. Актуальный статус ваших заказов указан в истории ниже.'
        : 'Войдите в аккаунт, чтобы проверить оплату заказа.'}
    </Alert>
  );
}
