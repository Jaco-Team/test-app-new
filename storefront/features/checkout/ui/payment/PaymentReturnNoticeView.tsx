import type { ReactNode } from 'react';
import { Alert, Button } from '@/storefront/shared/ui/PageMaterial';

interface NoticeProps {
  signedIn: boolean;
  onClose: () => void;
  confirmed?: boolean;
  busy?: boolean;
  onRetry?: () => void;
  children?: ReactNode;
}

export function PaymentReturnNoticeView({
  signedIn,
  onClose,
  confirmed,
  busy,
  onRetry,
  children,
}: NoticeProps) {
  return (
    <Alert
      severity={confirmed ? 'success' : 'info'}
      variant="outlined"
      icon={false}
      role="status"
      onClose={onClose}
      closeText="Закрыть уведомление"
      sx={{
        position: 'fixed',
        zIndex: 1500,
        top: 112,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(560px, calc(100vw - 32px))',
        boxSizing: 'border-box',
        px: 2,
        py: 1.5,
        alignItems: 'center',
        border: '1px solid #e5e7eb',
        borderRadius: '14px',
        bgcolor: '#fff',
        color: '#30343a',
        boxShadow: '0 12px 36px rgba(24, 29, 35, 0.18)',
        fontFamily: 'var(--inter-font)',
        fontSize: 14,
        lineHeight: 1.45,
        '& .MuiAlert-message': { flex: 1, minWidth: 0, py: 0 },
        '& .MuiAlert-action': { alignItems: 'center', p: 0, ml: 1 },
        '& .MuiIconButton-root': { width: 34, height: 34, color: '#5c626a' },
        '@media (min-width: 668px) and (max-width: 990px)': {
          top: 96,
          width: 'min(520px, calc(100vw - 32px))',
        },
        '@media (max-width: 667px)': {
          top: 'calc(76px + env(safe-area-inset-top, 0px))',
          width: 'calc(100vw - 24px)',
          px: 1.5,
          py: 1.25,
          borderRadius: '12px',
        },
      }}
    >
      {!signedIn
        ? 'Войдите в аккаунт, чтобы проверить оплату заказа.'
        : (children ??
          'Вы вернулись с оплаты. Актуальный статус ваших заказов указан в истории ниже.')}
      {signedIn && onRetry && (
        <Button
          disabled={busy}
          sx={{ fontSize: 14, minHeight: 40 }}
          onClick={onRetry}
        >
          Проверить ещё раз
        </Button>
      )}
    </Alert>
  );
}
