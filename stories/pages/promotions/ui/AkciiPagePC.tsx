import { useState, type ReactNode } from 'react';
import { useBasket } from '@stories/widgets/cart/model/useBasket';
import { promotionCatalog, type Promotion } from '@stories/widgets/promotions/model/fixtures';
import { PromotionsContent } from './PromotionsContent';

interface PromotionsPageProps {
  header?: ReactNode;
  footer?: ReactNode;
  promotions?: Promotion[];
  city?: string;
  slug?: string;
  showScrollTop?: boolean;
  onApply?: (code: string) => boolean;
}

export function AkciiPagePC({
  header, footer, city = 'Тольятти', promotions: offers, slug, showScrollTop, onApply,
}: PromotionsPageProps) {
  const [selected, setSelected] = useState<string>();
  const { cart, changeQuantity, applyPromo } = useBasket(promotionCatalog(city), {}, city);

  return (
    <>
      {header}
      <PromotionsContent
        offers={offers} slug={selected ?? slug} city={city}
        onSelect={(value) => { setSelected(value); window.scrollTo(0, 0); }}
        onApply={onApply ?? applyPromo} counts={cart.counts}
        onQuantityChange={changeQuantity}
        showScrollTop={showScrollTop}
      />
      {footer}
    </>
  );
}
