import '@fontsource/roboto-condensed/500.css';
import BadgeItem, {
  type BadgeType,
} from '@/storefront/entities/product/ui/badge/BadgeItem';
import './Badge.scss';

interface BadgeProps {
  type: BadgeType;
  size: 'big' | 'small';
  view?: string;
}

export const Badge = ({ size, type, view = 'pc' }: BadgeProps) => (
  <div className="story-product-badges">
    <BadgeItem size={size} type={type} view={view} />
  </div>
);

export { ProductBadges } from '@/storefront/entities/product/ui/badge/ProductBadges';
