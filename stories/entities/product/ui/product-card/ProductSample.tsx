import { useState } from 'react';
import {
  ProductAction,
  type CartCtaVariant,
} from '@/storefront/entities/product/ui/product-card/ProductAction';
import { ProductListFrame } from './ItemHome';
import { ProductSummary } from '@/storefront/entities/product/ui/product-card/ProductSummary';
import type { ProductItem } from '@/storefront/entities/product';
import './ProductSample.scss';

interface ProductSampleProps {
  item: ProductItem;
  initialCount?: number;
  disabled?: boolean;
  holdToClear?: boolean;
  summary?: boolean;
  ctaVariant?: CartCtaVariant;
}

// Сохраняем контекст стилей карточки, когда показываем её часть отдельно.
export function ProductSample({
  item,
  initialCount = 0,
  disabled,
  holdToClear,
  summary,
  ctaVariant,
}: ProductSampleProps) {
  const [count, setCount] = useState(initialCount);
  return (
    <ProductListFrame className="story-single-product product-sample">
      {(mobile) => {
        const part = summary ? (
          <ProductSummary item={item} mobile={mobile} />
        ) : (
          <ProductAction
            mobile={mobile}
            item={item}
            count={count}
            changeQuantity={setCount}
            disabled={disabled}
            holdToClear={holdToClear}
            ctaVariant={ctaVariant}
          />
        );
        return (
          <div
            className={mobile ? 'CardItemMobile' : 'CardItemPC'}
            data-summary={summary}
          >
            {mobile ? (
              <div className="CardContainer">
                <div className="CardInfoItem">{part}</div>
              </div>
            ) : (
              <div>{part}</div>
            )}
          </div>
        );
      }}
    </ProductListFrame>
  );
}
