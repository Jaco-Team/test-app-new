import BadgeItem from './BadgeItem';
import type { ProductItem } from '../product-card/model/types';

export function ProductBadges({
  product,
  mobile,
}: {
  product: ProductItem;
  mobile: boolean;
}) {
  const size = mobile ? 'small' : 'big';
  const view = mobile ? 'mobile' : 'pc';
  return (
    <div className="story-product-badges">
      <div className="badgecontainer">
        {product.is_new === '1' && (
          <BadgeItem size={size} type="new" view={view} />
        )}
        {product.is_hit === '1' && (
          <BadgeItem size={size} type="hit" view={view} />
        )}
        {product.is_updated === '1' && (
          <BadgeItem size={size} type="updated" view={view} />
        )}
        {product.tags?.includes(14) && (
          <BadgeItem
            size={mobile ? 'smallshort' : 'big'}
            type="hot"
            view={view}
          />
        )}
      </div>
    </div>
  );
}
