import type { Promotion } from '@/storefront/widgets/promotions/model/types';
import {
  BannerFullPC,
  type PromotionActions,
} from '@/storefront/widgets/promotions/ui/promotion-detail/BannerFullPC';

interface PromotionsViewProps {
  as?: 'main' | 'div';
  title?: string;
  offers: Promotion[];
  standalone?: boolean;
  mobile: boolean;
  showScrollTop?: boolean;
  actionsFor: (promotion: Promotion) => PromotionActions;
}

export function PromotionsView({
  title,
  offers,
  standalone,
  mobile,
  showScrollTop,
  as: Root = 'main',
  actionsFor,
}: PromotionsViewProps) {
  const layout = mobile ? 'akciiMobile' : 'akciiPC';

  return (
    <Root className="story-promotions promotions-page" id="offers-top">
      <div className={standalone ? `${layout} onePage` : layout}>
        {!standalone && (
          <h1 className="login">{title?.trim() || 'Выгодные предложения'}</h1>
        )}
        {!offers.length && <p role="status">Сейчас нет акций.</p>}
        {offers.map((promotion) => {
          const actions = actionsFor(promotion);
          return (
            <BannerFullPC
              key={`${actions.city}-${promotion.id}-${Boolean(standalone)}`}
              promotion={promotion}
              mobile={mobile}
              standalone={standalone}
              {...actions}
            />
          );
        })}
        {showScrollTop && <a href="#offers-top">Наверх ↑</a>}
      </div>
    </Root>
  );
}
