import { IconButton } from '@/storefront/shared/ui/PageMaterial';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';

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
