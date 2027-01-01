import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import {
  promotionsForCity,
  type Promotion,
} from '@stories/widgets/promotions/model/fixtures';
import {
  usePromotionPreview,
  type PreviewActions,
} from '@stories/widgets/promotions/ui/promotion-detail/usePromotionPreview';
import { PromotionsView } from '@/storefront/pages/promotions/ui/PromotionsView';
import './AkciiPagePC.scss';

interface PromotionsContentProps extends PreviewActions {
  as?: 'main' | 'div';
  slug?: string;
  offers?: Promotion[];
  showScrollTop?: boolean;
}

export function PromotionsContent({
  slug,
  offers: initialOffers,
  showScrollTop,
  as,
  ...actions
}: PromotionsContentProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const offers = initialOffers ?? promotionsForCity(actions.city);
  const selected =
    slug &&
    offers.find((offer) => offer.slug.toLowerCase() === slug.toLowerCase());
  const { onOpenProduct, modal } = usePromotionPreview(actions);

  return (
    <>
      <PromotionsView
        as={as}
        offers={selected ? [selected] : offers}
        standalone={Boolean(selected)}
        mobile={mobile}
        showScrollTop={showScrollTop}
        actionsFor={() => ({ ...actions, onOpenProduct })}
      />
      {modal}
    </>
  );
}
