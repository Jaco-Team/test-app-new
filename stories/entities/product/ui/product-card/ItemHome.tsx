import { createContext, use, useState, type ReactNode } from 'react';
import { CatalogCardView } from '@/storefront/entities/product/ui/product-card/CatalogCardView';
import { CatalogGrid } from '@/storefront/entities/product/ui/product-card/CatalogGrid';
import useMediaQuery from '@mui/material/useMediaQuery';
import { placeholder_img } from '@/storefront/shared/media/placeholder';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import { createProductImageSources } from '../../model/productImage';
import { ProductModal } from '../product-modal/ProductModal';
import type {
  ProductRelations,
  ProductItem,
} from '@/storefront/entities/product';
import './ItemHome.scss';

interface ItemHomeProps extends ProductItem {
  relations?: ProductRelations;
  onQuantityChange?: (quantity: number) => void;
  imageSizes?: string;
}

const ListRelations = createContext<ProductRelations | undefined>(undefined);

interface ProductListFrameProps {
  title?: string;
  className: string;
  relations?: ProductRelations;
  children: (mobile: boolean) => ReactNode;
}

export function ProductListFrame({
  title,
  className,
  relations,
  children,
}: ProductListFrameProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  return (
    <div className="story-product-list">
      <ListRelations.Provider value={relations}>
        <CatalogGrid title={title} mobile={mobile} className={className}>
          {children(mobile)}
        </CatalogGrid>
      </ListRelations.Provider>
    </div>
  );
}

// Корзина и диалог Storybook управляются локально.
export function CatalogCard({
  mobile,
  relations,
  onQuantityChange,
  imageSizes,
  ...item
}: ItemHomeProps & { mobile: boolean }) {
  const [isOpen, setOpen] = useState(false);
  const [localCount, setLocalCount] = useState<number>();
  // Только открытая карточка подписывается на изменения каталога для рекомендаций.
  const modalRelations = isOpen ? (relations ?? use(ListRelations)) : undefined;
  const image = createProductImageSources(item.img_app, 'card');
  const count =
    (onQuantityChange ? undefined : localCount) ?? (Number(item.count) || 0);
  const changeQuantity = onQuantityChange ?? setLocalCount;
  return (
    <>
      <CatalogCardView
        item={item}
        mobile={mobile}
        count={count}
        changeQuantity={changeQuantity}
        onOpen={() => setOpen(true)}
        image={
          <ResponsiveImage
            {...image}
            sizes={imageSizes ?? image.sizes}
            alt={item.name}
            width={585}
            height={585}
            fallbackSrc={placeholder_img}
          />
        }
      />
      {isOpen && (
        <ProductModal
          {...modalRelations}
          isOpen
          onClose={() => setOpen(false)}
          product={{ ...item, count: String(count) }}
          onQuantityChange={changeQuantity}
        />
      )}
    </>
  );
}

export function ItemHome(props: ItemHomeProps) {
  return (
    <ProductListFrame className="story-single-product">
      {(mobile) => <CatalogCard {...props} mobile={mobile} />}
    </ProductListFrame>
  );
}
