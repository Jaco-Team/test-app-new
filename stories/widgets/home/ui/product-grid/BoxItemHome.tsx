import { memo } from 'react';
import { useEventCallback } from '@mui/material';
import {
  CatalogCard,
  ProductListFrame,
} from '@stories/entities/product/ui/product-card/ItemHome';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import type { ProductRelations } from '@stories/entities/product/ui/product-modal/model/types';
import './BoxItemHome.scss';

interface BoxItemHomeProps extends Omit<
  ProductRelations,
  'onProductQuantityChange'
> {
  title?: string;
  cards?: ProductItem[];
  counts?: Record<string, number>;
  onQuantityChange?: (id: string, count: number) => void;
}

const GridCard = memo(function GridCard({
  product,
  mobile,
  count,
  onQuantityChange,
}: {
  product: ProductItem;
  mobile: boolean;
  count?: string;
  onQuantityChange?: BoxItemHomeProps['onQuantityChange'];
}) {
  return (
    <CatalogCard
      {...product}
      count={count}
      mobile={mobile}
      imageSizes="(max-width: 667px) 42.735vw, (max-width: 990px) 30vw, 21.66065vw"
      onQuantityChange={
        onQuantityChange &&
        ((quantity) => onQuantityChange(product.id, quantity))
      }
    />
  );
});

export function BoxItemHome({
  title,
  cards = [],
  counts,
  onQuantityChange,
  ...relations
}: BoxItemHomeProps) {
  const changeQuantity = useEventCallback((id: string, count: number) =>
    onQuantityChange?.(id, count)
  );
  return (
    <ProductListFrame
      title={title}
      className="home-product-grid"
      relations={{ ...relations, onProductQuantityChange: onQuantityChange }}
    >
      {(mobile) =>
        cards.map((product) => (
          <GridCard
            key={product.id}
            product={product}
            mobile={mobile}
            count={counts ? String(counts[product.id] ?? 0) : product.count}
            onQuantityChange={onQuantityChange && changeQuantity}
          />
        ))
      }
    </ProductListFrame>
  );
}
