import { Typography } from '@/storefront/shared/ui/PageMaterial';
import { badgeColors } from '@/storefront/shared/ui/palette/badges';

export type BadgeType = keyof typeof badgeColors;

const labels: Record<BadgeType, string> = {
  new: 'новинка',
  hit: 'хит',
  sale: 'скидка',
  updated: 'Обновлено',
  hot: 'Остро',
};

export default function BadgeItem({
  size,
  view,
  type,
}: {
  size: 'big' | 'small' | 'smallshort';
  view: string;
  type: BadgeType;
}) {
  return (
    <div className={'badge container ' + view}>
      <div className={'shadow ' + size} />
      <div
        className={'box ' + size}
        style={{ backgroundColor: badgeColors[type] }}
      >
        <Typography component="span">{labels[type]}</Typography>
      </div>
    </div>
  );
}
