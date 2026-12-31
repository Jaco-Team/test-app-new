import Image from 'next/image';
import { Typography } from '@/ui/PageMaterial';
import {
  SAMARA_ENTRANCE_WORKS_PHOTO,
  SAMARA_ENTRANCE_WORKS_PHOTO_HEIGHT,
  SAMARA_ENTRANCE_WORKS_PHOTO_WIDTH,
  SAMARA_ENTRANCE_WORKS_MODAL_TEXT,
  SAMARA_ENTRANCE_WORKS_MODAL_TITLE,
} from '@/utils/samaraEntranceWorksModal';
import { NoticeDialog, type NoticeProps } from './NoticeDialog';

export function SamaraEntranceWorksModal(props: NoticeProps) {
  return (
    <NoticeDialog {...props} variant="works" label={SAMARA_ENTRANCE_WORKS_MODAL_TITLE}>
      <div className="modalSamaraEntranceWorks__photo">
        <Image
          alt="Входная группа на Куйбышева на ремонте"
          src={SAMARA_ENTRANCE_WORKS_PHOTO}
          width={SAMARA_ENTRANCE_WORKS_PHOTO_WIDTH}
          height={SAMARA_ENTRANCE_WORKS_PHOTO_HEIGHT}
          loading="eager"
          sizes="(max-width: 667px) 92vw, (max-width: 990px) 31vw, 25vw"
        />
      </div>
      <div className="modalSamaraEntranceWorks__text">
        <Typography component="p" className="modalSamaraEntranceWorks__title">
          {SAMARA_ENTRANCE_WORKS_MODAL_TITLE}
        </Typography>
        <Typography component="span">{SAMARA_ENTRANCE_WORKS_MODAL_TEXT}</Typography>
      </div>
    </NoticeDialog>
  );
}
