import useMediaQuery from '@mui/material/useMediaQuery';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { promotionsForCity, type Promotion } from '@stories/widgets/promotions/model/fixtures';
import { BannerFullPC, type PromotionActions } from '@stories/widgets/promotions/ui/promotion-detail/BannerFullPC';
import './AkciiPagePC.scss';

interface PromotionsContentProps extends PromotionActions {
  as?: 'main' | 'div';
  slug?: string;
  offers?: Promotion[];
  showScrollTop?: boolean;
}

export function PromotionsContent({
  slug, offers: initialOffers, showScrollTop, as: Root = 'main', ...actions
}: PromotionsContentProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const offers = initialOffers ?? promotionsForCity(actions.city);
  const selected = slug && offers.find((offer) => offer.slug.toLowerCase() === slug.toLowerCase());
  const layout = mobile ? 'akciiMobile' : 'akciiPC';

  return (
    <Root className="story-promotions promotions-page" id="offers-top">
      <div className={selected ? `${layout} onePage` : layout}>
        {!selected && <h1 className="login">Выгодные предложения</h1>}
        {!offers.length && <p role="status">Сейчас нет акций.</p>}
        {(selected ? [selected] : offers).map((promotion) => (
          <BannerFullPC
            key={`${actions.city}-${promotion.id}-${Boolean(selected)}`} promotion={promotion} mobile={mobile} standalone={Boolean(selected)}
            {...actions}
          />
        ))}
        {showScrollTop && <a href="#offers-top">Наверх ↑</a>}
      </div>
    </Root>
  );
}
