import { useEffect, useId, useState } from 'react';
import {
  Dialog,
  DialogContent,
  LinearProgress,
} from '@/storefront/shared/ui/PageMaterial';
import { CloseButton } from '../button/CloseButton';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';

export function ModalAlert({
  message,
  success = false,
  paused = false,
  onClose,
}: {
  message: string;
  success?: boolean;
  paused?: boolean;
  onClose: () => void;
}) {
  const title = useId();
  const mobile = useHomeMobileLayout();
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(
      () => setProgress((value) => Math.min(100, value + 5)),
      400
    );
    return () => window.clearInterval(timer);
  }, [paused]);
  useEffect(() => {
    if (progress === 100) onClose();
  }, [progress, onClose]);
  return (
    <Dialog
      open
      fullWidth
      onClose={onClose}
      aria-labelledby={title}
      className={
        mobile
          ? 'story-modal-alert modalAlertMobile'
          : 'story-modal-alert modalAlertPC'
      }
      slotProps={{ paper: { role: 'alertdialog' } }}
    >
      <DialogContent data-success={success}>
        <CloseButton
          className="alert-close"
          label="Закрыть уведомление"
          onClick={onClose}
        />
        <div className="containerAlert">
          <span id={title}>{message}</span>
          <LinearProgress
            variant="determinate"
            value={progress}
            aria-label="До закрытия уведомления"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
