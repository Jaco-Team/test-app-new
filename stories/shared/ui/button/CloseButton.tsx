import { IconButton } from '@/site/shared/ui/PageMaterial';
import { IconClose } from '@/site/shared/ui/Icons';

export function CloseButton({
  label = 'Закрыть',
  onClick,
  className = 'closeButton',
}: {
  label?: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <IconButton className={className} aria-label={label} onClick={onClick}>
      <IconClose />
    </IconButton>
  );
}
