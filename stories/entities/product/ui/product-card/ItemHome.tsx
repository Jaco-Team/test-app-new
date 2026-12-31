import { createContext, use, useId, useState, type ReactNode } from 'react';
import Grid from '@mui/material/Grid';
import { ProductAction } from './ProductAction';
import { ProductSummary } from './ProductSummary';
import useMediaQuery from '@mui/material/useMediaQuery';
import { placeholder_img } from '@/public/placeholder_img';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import { createProductImageSources } from '../../model/productImage';
import { ProductBadges } from '../badge/Badge';
import { ProductModal } from '../product-modal/ProductModal';
import type { ProductRelations } from '../product-modal/model/types';
import type { ProductItem } from './model/types';
import './ItemHome.scss';

interface ItemHomeProps extends ProductItem {
  relations?: ProductRelations;
  onQuantityChange?: (quantity: number) => void;
  imageSizes?: string;
}

const ListRelations = createContext<ProductRelations | undefined>(undefined);

interface ProductListFrameProps {
  className: string;
  relations?: ProductRelations;
  children: (mobile: boolean) => ReactNode;
}

export function ProductListFrame({ className, relations, children }: ProductListFrameProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const container = mobile ? 'ContainerCardItemMobile' : 'ContainerCardItemPC';
  return (
    <div className="story-product-list">
      <ListRelations.Provider value={relations}>
        <div className={`${container} ${className}`}>{children(mobile)}</div>
      </ListRelations.Provider>
    </div>
  );
}

// Разметка modules/home/cardItem/cardItem{Pc,Mobile}.js. Корзина и диалог
// управляются локально, без стора приложения, метрики и A/B-эксперимента.
export function CatalogCard({ mobile, relations, onQuantityChange, imageSizes, ...item }: ItemHomeProps & { mobile: boolean }) {
  const [isOpen, setOpen] = useState(false);
  const [localCount, setLocalCount] = useState<number>();
  // Только открытая карточка подписывается на изменения каталога для рекомендаций.
  const modalRelations = isOpen ? relations ?? use(ListRelations) : undefined;
  const descriptionId = useId();
  const image = createProductImageSources(item.img_app, 'card');
  const count = (onQuantityChange ? undefined : localCount) ?? (Number(item.count) || 0);
  const changeQuantity = onQuantityChange ?? setLocalCount;
  const info = (
    <>
      <ProductSummary item={item} mobile={mobile} descriptionId={descriptionId} />
      <ProductAction item={item} mobile={mobile} count={count} changeQuantity={changeQuantity} />
    </>
  );

  return (
    <article className={mobile ? 'CardItemMobileMotion' : 'CardItemPCMotion'} aria-label={item.name}>
      <Grid
        className={`ItemHomePc ${mobile ? 'CardItemMobile' : 'CardItemPC'}${count > 0 ? ' active' : ''}`}
        sx={{ display: 'flex' }}
      >
        <div className={mobile ? 'CardContainer' : undefined}>
          <button
            type="button"
            className="story-product-open"
            aria-haspopup="dialog"
            aria-label={`Открыть ${item.name}`}
            aria-describedby={descriptionId}
            onClick={() => setOpen(true)}
          />
          <div className={mobile ? 'CardImg' : 'imgItem'}>
            <ResponsiveImage
              {...image}
              sizes={imageSizes ?? image.sizes}
              alt={item.name}
              width={585}
              height={585}
              fallbackSrc={placeholder_img}
            />
            <ProductBadges product={item} mobile={mobile} />
          </div>
          {mobile ? <div className="CardInfoItem">{info}</div> : info}
        </div>
      </Grid>
      {isOpen && (
        <ProductModal
          {...modalRelations}
          isOpen
          onClose={() => setOpen(false)}
          product={{ ...item, count: String(count) }}
          onQuantityChange={changeQuantity}
        />
      )}
    </article>
  );
}

export function ItemHome(props: ItemHomeProps) {
  return (
    <ProductListFrame className="story-single-product">
      {(mobile) => <CatalogCard {...props} mobile={mobile} />}
    </ProductListFrame>
  );
}
