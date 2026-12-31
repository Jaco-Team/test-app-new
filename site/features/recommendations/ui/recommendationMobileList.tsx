import type { Product } from '@/site/entities/session/model/contracts';
import type { MouseEvent } from 'react';
import { RecommendationList } from '@/stories/entities/product/ui/product-modal/RecommendationList';
import CdnPicture from '@/site/shared/ui/CdnPicture';

import {
  getItemImageSrcSet,
  getItemImageUrl,
} from '@/site/shared/media/itemImage';
import {
  getRecommendationLimit,
  isRecommendationsEnabled,
} from '@/site/shared/lib/recommendations';
import useRecommendationView, {
  type RecommendationView,
} from '../model/useRecommendationView';

type Action = (
  item: Product,
  event: MouseEvent<HTMLButtonElement>,
  position: number
) => void;

const EMPTY_RECOMMENDATIONS: Product[] = [];

interface RecommendationProps extends Partial<
  Omit<RecommendationView, 'surface' | 'recommendations'>
> {
  recommendations?: Product[] | null | { st: false };
  catalog?: Product[];
  title?: string;
  variant?: 'cart' | 'product';
  requiresRecommendationsEnabled?: boolean;
  onSelect?: Action;
  onOpen?: Action;
  onAdd?: Action;
  onRemove?: Action;
  getCount?: (item: Product) => number;
  getLimit?: (item: Product) => number;
}

function getRecommendationImageSrcSet(
  imageName: string | undefined,
  format: string
) {
  return getItemImageSrcSet(imageName ?? '', format, 'thumbnail');
}

export default function RecommendationMobileList({
  recommendations = EMPTY_RECOMMENDATIONS,
  catalog,
  limit = getRecommendationLimit(),
  title = 'С этим блюдом заказывают',
  variant = 'product',
  requiresRecommendationsEnabled = true,
  recUuid,
  cartExperiment,
  onSelect,
  onOpen,
  onAdd,
  onRemove,
  getCount,
  getLimit,
}: RecommendationProps) {
  const list = Array.isArray(recommendations)
    ? recommendations.slice(0, limit)
    : [];
  const surface = variant === 'cart' ? 'cart_upsell' : 'item_page';
  const enabled =
    !requiresRecommendationsEnabled || isRecommendationsEnabled(surface);
  const listRef = useRecommendationView({
    recUuid: enabled && requiresRecommendationsEnabled ? recUuid : undefined,
    surface,
    cartExperiment,
    recommendations: Array.isArray(recommendations)
      ? recommendations
      : EMPTY_RECOMMENDATIONS,
    limit,
  });

  if (!enabled || !list.length) {
    return null;
  }

  return (
    <RecommendationList
      products={list}
      title={title}
      variant={variant === 'cart' ? 'cart' : 'product'}
      listRef={listRef}
      describe={(item) => {
        const id = item?.item_id ?? item?.id;
        // Лента сохраняется до закрытия, а цены города могут обновиться раньше.
        const current = catalog?.find(
          (product) => Number(product.id) === Number(id)
        );
        return {
          id,
          name: item?.name ?? '',
          price: String(current?.price ?? item?.one_price ?? item?.price ?? ''),
          count: getCount?.(item),
          limit: getLimit?.(item),
        };
      }}
      onSelect={onOpen || onSelect || (() => {})}
      onChange={(item, next, current, event, position) => {
        const action = next > current ? onAdd || onSelect || onOpen : onRemove;
        action?.(item, event, position);
      }}
      renderImage={(item) => (
        <CdnPicture
          image={{
            alt: item?.name || 'Рекомендованное блюдо',
            src: getItemImageUrl(item?.img_app, '366x366', 'jpg'),
            width: 116,
            height: 116,
            loading: 'lazy',
            decoding: 'async',
            draggable: false,
          }}
        >
          {['webp', 'jpg'].map((format) => (
            <source
              key={format}
              type={format === 'jpg' ? 'image/jpeg' : 'image/webp'}
              srcSet={getRecommendationImageSrcSet(item?.img_app, format)}
              sizes="(max-width: 667px) 116px, (max-width: 990px) 112px, 111px"
            />
          ))}
        </CdnPicture>
      )}
    />
  );
}
