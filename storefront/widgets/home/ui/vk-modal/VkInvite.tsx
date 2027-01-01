import { Typography } from '@/storefront/shared/ui/PageMaterial';
import { NoticeDialog, type NoticeProps } from '../service-notice/NoticeDialog';

interface VkInviteProps extends NoticeProps {
  href: string;
}

export function VkInvite({ open, onClose, href }: VkInviteProps) {
  if (!href) return null;

  return (
    <NoticeDialog
      open={open}
      onClose={onClose}
      variant="vk"
      label="Жако ВКонтакте"
    >
      <div className="loginHeader">
        <Typography component="span">
          Подпишитесь на{' '}
          <a href={href} target="_blank" rel="noreferrer">
            нашу группу ВКонтакте
          </a>
          , где мы рассказываем о новинках, проводим конкурсы и разыгрываем
          вкусные призы.
        </Typography>
      </div>
      <a
        className="buttons"
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={onClose}
      >
        Жако ВКонтакте
      </a>
    </NoticeDialog>
  );
}
