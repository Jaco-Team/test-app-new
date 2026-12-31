import '@fontsource/roboto-condensed/500.css';
import BadgeItem from '@/modules/home/cardItem/badge';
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

export { ProductBadges } from './ProductBadges';
