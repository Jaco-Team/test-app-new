import { useState, type ComponentType } from 'react';
import type { NoticeProps } from '@/storefront/widgets/home/ui/service-notice/NoticeDialog';

interface PreviewProps extends NoticeProps {
  component: ComponentType<NoticeProps>;
}

export function NoticePreview({
  component: Notice,
  open,
  onClose,
}: PreviewProps) {
  const [closed, setClosed] = useState(false);
  return (
    <>
      {closed && (
        <button type="button" onClick={() => setClosed(false)}>
          Показать уведомление
        </button>
      )}
      <Notice
        open={open && !closed}
        onClose={() => {
          setClosed(true);
          onClose();
        }}
      />
    </>
  );
}
