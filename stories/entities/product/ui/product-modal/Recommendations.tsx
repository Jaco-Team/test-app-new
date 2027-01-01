import { useCallback, useRef, useState } from 'react';
import { RecommendationList } from '@/storefront/entities/product/ui/product-modal/RecommendationList';
import { RecommendationToast } from '@/storefront/entities/product/ui/product-modal/RecommendationToast';
import { placeholder_img } from '@/storefront/shared/media/placeholder';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import { createProductImageSources } from '../../model/productImage';
export { RecommendationAction } from '@/storefront/entities/product/ui/product-modal/RecommendationList';
import type { ProductItem } from '@/storefront/entities/product';
import './Recommendations.scss';

interface RecommendationsProps {
  products: ProductItem[];
  variant?: 'cart' | 'product';
  title?: string;
  onSelect: (id: string) => void;
  onChange: (id: string, value: number) => void;
}

// Лента site/features/recommendations/ui/recommendationMobileList.tsx без событий аналитики.
export function Recommendations({
  products,
  onSelect,
  onChange,
  variant = 'product',
  title = 'С этим блюдом заказывают',
}: RecommendationsProps) {
  const list = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<{
    list: HTMLDivElement;
    revision: number;
  }>();
  const dismiss = useCallback(() => setNotice(undefined), []);
  return (
    <>
      <RecommendationList
        products={products}
        describe={(item) => item}
        title={title}
        variant={variant}
        listRef={list}
        onSelect={(item) => onSelect(item.id)}
        renderImage={({ img_app, name }) => (
          <ResponsiveImage
            {...createProductImageSources(img_app, 'thumbnail')}
            alt={name}
            width={116}
            height={116}
            fallbackSrc={placeholder_img}
          />
        )}
        onChange={({ id }, next, current) => {
          onChange(id, next);
          const target = list.current;
          if (next > current && target) {
            setNotice((previous) => ({
              list: target,
              revision: (previous?.revision ?? 0) + 1,
            }));
          }
        }}
      />
      {notice && (
        <RecommendationToast
          key={notice.revision}
          list={notice.list}
          onDismiss={dismiss}
        />
      )}
    </>
  );
}
