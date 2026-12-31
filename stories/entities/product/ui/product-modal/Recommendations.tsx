import { useCallback, useRef, useState } from 'react';
import { useRecommendationScroll } from './useRecommendationScroll';
import { RecommendationToast } from './RecommendationToast';
import { placeholder_img } from '@/public/placeholder_img';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import { createProductImageSources } from '../../model/productImage';
import { productPrice } from '../../model/productInfo';
import type { ProductItem } from '../product-card/model/types';
import './Recommendations.scss';

type ActionProps = Pick<ProductItem, 'name' | 'price'> & {
  value: number;
  onChange: (value: number) => void;
};

export function RecommendationAction({ name, price, value, onChange }: ActionProps) {
  // При смене цены и счётчика сохраняем место клавиатурного фокуса в ленте.
  const restoreFocus = useRef(false);
  const change = (next: number, detail: number) => {
    restoreFocus.current = detail === 0 && (!value || !next || next === 99);
    onChange(next);
  };
  const focusAction = (button: HTMLButtonElement | null) => {
    if (button && restoreFocus.current) {
      restoreFocus.current = false;
      button.focus({ preventScroll: true });
    }
  };

  if (!value) {
    return (
      <button type="button" ref={focusAction} className="RecommendationModalCardMobilePrice"
        aria-label={`Добавить «${name}» в корзину за ${productPrice(price)}`} onClick={event => change(1, event.detail)}>
        {productPrice(price)}
      </button>
    );
  }
  return (
    <div className="RecommendationModalCardMobileCounter" role="group" aria-label={`Количество блюда «${name}» в корзине`}>
      <button type="button" className="RecommendationModalCardMobileCounterButton"
        ref={value >= 99 ? focusAction : undefined} aria-label={`Уменьшить количество «${name}»`}
        onClick={event => change(value - 1, event.detail)} />
      <span className="RecommendationModalCardMobileCounterValue" aria-live="polite">{value}</span>
      <button type="button" className="RecommendationModalCardMobileCounterButton"
        ref={focusAction} aria-label={`Добавить «${name}» в корзину`} disabled={value >= 99}
        onClick={event => change(value + 1, event.detail)} />
    </div>
  );
}

interface RecommendationsProps {
  products: ProductItem[];
  variant?: 'cart' | 'product';
  title?: string;
  onSelect: (id: string) => void;
  onChange: (id: string, value: number) => void;
}

// Лента modules/recommendations/recommendationMobileList без событий аналитики.
export function Recommendations({ products, onSelect, onChange, variant = 'product', title = 'С этим блюдом заказывают' }: RecommendationsProps) {
  const list = useRef<HTMLDivElement>(null);
  const scroll = useRecommendationScroll();
  const [notice, setNotice] = useState<{ list: HTMLDivElement; revision: number }>();
  const dismiss = useCallback(() => setNotice(undefined), []);
  if (!products.length) return null;
  return (
    <div className="RecommendationModalCardMobile" data-recommendation-variant={variant}>
      <div className="RecommendationModalCardMobileTitle" role="heading" aria-level={3}>{title}</div>
      <div className="RecommendationModalCardMobileList"
        onDragStart={(event) => event.preventDefault()}
        ref={list} {...scroll}
      >
        {products.map(({ id, name, price, count, img_app }) => {
          const value = Number(count) || 0;
          return (
            <div className={`RecommendationModalCardMobileItem${value ? ' RecommendationModalCardMobileItemSelected' : ''}`}
              data-selected={value > 0} key={id} role="group" aria-label={name}>
              <button className="RecommendationModalCardMobileOpen" type="button"
                aria-label={`Открыть блюдо «${name}»`} onClick={() => onSelect(id)}>
                <span className="RecommendationModalCardMobileImage">
                  <ResponsiveImage {...createProductImageSources(img_app, 'thumbnail')} alt={name}
                    width={116} height={116} fallbackSrc={placeholder_img} />
                </span>
                <span className="RecommendationModalCardMobileInfo">
                  <span className="RecommendationModalCardMobileName"><span>{name}</span></span>
                </span>
              </button>
              <RecommendationAction name={name} price={price} value={value} onChange={(next) => {
                onChange(id, next);
                const target = list.current;
                if (next > value && target) {
                  setNotice(previous => ({ list: target, revision: (previous?.revision ?? 0) + 1 }));
                }
              }} />
            </div>
          );
        })}
      </div>
      {notice && <RecommendationToast key={notice.revision} list={notice.list} onDismiss={dismiss} />}
    </div>
  );
}
