import Image from 'next/image';
import { Typography } from '@/storefront/shared/ui/PageMaterial';
import {
  NoticeDialog,
  type NoticeProps,
} from '@/storefront/widgets/home/ui/service-notice/NoticeDialog';

const title = 'Важная информация';
const message =
  'На Куйбышева ремонтируют вход. Зал и самовывоз временно недоступны. Доставка и остальные кафе работают в обычном режиме.';

export function SamaraEntranceWorksModal(props: NoticeProps) {
  return (
    <NoticeDialog {...props} variant="works" label={title}>
      <div className="modalSamaraEntranceWorks__photo">
        <Image
          alt="Входная группа на Куйбышева на ремонте"
          src="/images/samara-kuybysheva-entrance.jpg"
          width={880}
          height={500}
          loading="eager"
          sizes="(max-width: 667px) 92vw, (max-width: 990px) 31vw, 25vw"
        />
      </div>
      <div className="modalSamaraEntranceWorks__text">
        <Typography component="p" className="modalSamaraEntranceWorks__title">
          {title}
        </Typography>
        <Typography component="span">{message}</Typography>
      </div>
    </NoticeDialog>
  );
}
