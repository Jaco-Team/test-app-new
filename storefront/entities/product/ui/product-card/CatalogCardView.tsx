import { useId, type ReactNode } from 'react';
import { Grid } from '@/storefront/shared/ui/PageMaterial';
import { ProductAction, type CartCtaVariant } from './ProductAction';
import { ProductSummary } from './ProductSummary';
import { ProductBadges } from '../badge/ProductBadges';
import type { ProductItem } from '../../model/types';

interface CatalogCardViewProps {
  item: ProductItem;
  mobile: boolean;
  image: ReactNode;
  anchor?: string;
  count: number;
  ctaVariant?: CartCtaVariant;
  changeQuantity: (quantity: number) => void;
  onOpen: () => void;
}

export function CatalogCardView({
  item,
  mobile,
  image,
  anchor,
  count,
  ctaVariant,
  changeQuantity,
  onOpen,
}: CatalogCardViewProps) {
  const descriptionId = useId();
  const info = (
    <>
      <ProductSummary
        item={item}
        mobile={mobile}
        descriptionId={descriptionId}
      />
      <ProductAction
        item={item}
        mobile={mobile}
        count={count}
        changeQuantity={changeQuantity}
        ctaVariant={ctaVariant}
      />
    </>
  );

  return (
    <article
      className={mobile ? 'CardItemMobileMotion' : 'CardItemPCMotion'}
      aria-label={item.name}
    >
      <Grid
        className={`ItemHomePc ${mobile ? 'CardItemMobile' : 'CardItemPC'}${count > 0 ? ' active' : ''}`}
        {...(anchor ? { id: anchor, name: anchor } : {})}
        sx={{ display: 'flex' }}
      >
        <div className={mobile ? 'CardContainer' : undefined}>
          <button
            type="button"
            className="story-product-open"
            aria-haspopup="dialog"
            aria-label={`Открыть ${item.name}`}
            aria-describedby={descriptionId}
            onClick={onOpen}
          />
          <div className={mobile ? 'CardImg' : 'imgItem'}>
            {image}
            <ProductBadges product={item} mobile={mobile} />
          </div>
          {mobile ? <div className="CardInfoItem">{info}</div> : info}
        </div>
      </Grid>
    </article>
  );
}
