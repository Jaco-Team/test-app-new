import '@fontsource/roboto-condensed/500.css';
import BadgeItem from '@/modules/home/cardItem/badge';
import type { ProductItem } from '../product-card/model/types';
import './Badge.scss';

interface BadgeProps {
  type: 'new' | 'hit' | 'sale' | 'updated' | 'hot';
  size: 'big' | 'small';
  view?: string;
}

export const Badge = ({ size, type, view = 'pc' }: BadgeProps) => (
  <div className="story-product-badges">
    <BadgeItem size={size} type={type} view={view} />
  </div>
);

export function ProductBadges({ product, mobile }: { product: ProductItem; mobile: boolean }) {
  const size = mobile ? 'small' : 'big';
  const view = mobile ? 'mobile' : 'pc';
  return (
    <div className="story-product-badges">
      <div className="badgecontainer">
        {product.is_new === '1' && <BadgeItem size={size} type="new" view={view} />}
        {product.is_hit === '1' && <BadgeItem size={size} type="hit" view={view} />}
        {product.is_updated === '1' && <BadgeItem size={size} type="updated" view={view} />}
        {product.tags?.includes(14) && (
          <BadgeItem size={mobile ? 'smallshort' : 'big'} type="hot" view={view} />
        )}
      </div>
    </div>
  );
}
