import { Typography } from '@/storefront/shared/ui/PageMaterial';
import {
  NoticeDialog,
  type NoticeProps,
} from '@/storefront/widgets/home/ui/service-notice/NoticeDialog';

const title = 'Возможны сбои в работе сайта, кафе и доставки.';

export function PointCloseModal(props: NoticeProps) {
  return (
    <NoticeDialog {...props} variant="point" label={title}>
      <div className="loginHeader">
        <Typography component="span">
          {title}
          <br />
          <br />
          Из-за ограничений мобильного интернета возможны перебои с доставкой и
          оплатой в кафе.
          <br />
          Спасибо за понимание!
        </Typography>
      </div>
    </NoticeDialog>
  );
}
