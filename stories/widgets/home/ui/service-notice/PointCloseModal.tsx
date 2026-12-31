import { Typography } from '@/ui/PageMaterial';
import { NoticeDialog, type NoticeProps } from './NoticeDialog';

const title = 'Возможны сбои в работе сайта, кафе и доставки.';

export function PointCloseModal(props: NoticeProps) {
  return (
    <NoticeDialog {...props} variant="point" label={title}>
      <div className="loginHeader">
        <Typography component="span">
          {title}<br /><br />
          Уважаемые клиенты! С 7 по 9 мая 2025 года возможны ограничения мобильного интернета на фоне
          проведения мероприятий, посвященных 80-летию Победы. Это может отразиться на стабильности
          работы сайта, доставки и оплаты в кафе.<br />
          Спасибо за понимание!
        </Typography>
      </div>
    </NoticeDialog>
  );
}
