import { useRef, type MouseEvent, type ReactNode, type Ref } from 'react';
import { itemQuantityLimit } from '@/site/shared/lib/cartLimits';
import { useRecommendationScroll } from './useRecommendationScroll';
import { productPrice } from '../../model/productInfo';
import type { ProductItem } from '../product-card/model/types';

type ActionProps = Pick<ProductItem, 'name' | 'price'> & {
  value: number;
  max?: number;
  onChange: (value: number, event: MouseEvent<HTMLButtonElement>) => void;
};

export function RecommendationAction({
  name,
  price,
  value,
  max = 99,
  onChange,
}: ActionProps) {
  // При смене цены и счётчика сохраняем место клавиатурного фокуса в ленте.
  const restoreFocus = useRef(false);
  const change = (next: number, event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    restoreFocus.current =
      event.detail === 0 && (!value || !next || next === max);
    onChange(next, event);
  };
  const focusAction = (button: HTMLButtonElement | null) => {
    if (button && restoreFocus.current) {
      restoreFocus.current = false;
      button.focus({ preventScroll: true });
    }
  };

  if (!value) {
    const text =
      price !== '' && Number.isFinite(Number(price)) ? productPrice(price) : '';
    return (
      <button
        type="button"
        ref={focusAction}
        className="RecommendationModalCardMobilePrice"
        disabled={max <= 0}
        aria-label={`Добавить «${name}» в корзину${text ? ` за ${text}` : ''}`}
        onClick={(event) => change(1, event)}
      >
        {text}
      </button>
    );
  }
  return (
    <div
      className="RecommendationModalCardMobileCounter"
      role="group"
      onClick={(event) => event.stopPropagation()}
      aria-label={`Количество блюда «${name}» в корзине`}
    >
      <button
        type="button"
        className="RecommendationModalCardMobileCounterButton"
        ref={value >= max ? focusAction : undefined}
        aria-label={`Уменьшить количество «${name}»`}
        onClick={(event) => change(value - 1, event)}
      />
      <span
        className="RecommendationModalCardMobileCounterValue"
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        className="RecommendationModalCardMobileCounterButton"
        ref={focusAction}
        aria-label={`Добавить «${name}» в корзину`}
        disabled={value >= max}
        onClick={(event) => change(value + 1, event)}
      />
    </div>
  );
}

interface RecommendationListProps<T> {
  products: readonly T[];
  title: string;
  variant: 'product' | 'cart';
  listRef?: Ref<HTMLDivElement>;
  max?: number;
  describe: (item: T) => {
    id?: string | number;
    name: string;
    price: string;
    count?: string | number;
    limit?: number;
  };
  renderImage: (item: T) => ReactNode;
  onSelect: (
    item: T,
    event: MouseEvent<HTMLButtonElement>,
    position: number
  ) => void;
  onChange: (
    item: T,
    next: number,
    current: number,
    event: MouseEvent<HTMLButtonElement>,
    position: number
  ) => void;
}

export function RecommendationList<T>({
  products,
  title,
  variant,
  listRef,
  max,
  describe,
  renderImage,
  onSelect,
  onChange,
}: RecommendationListProps<T>) {
  const scroll = useRecommendationScroll();
  if (!products.length) return null;
  return (
    <div
      className="RecommendationModalCardMobile"
      data-recommendation-variant={variant}
    >
      <div
        className="RecommendationModalCardMobileTitle"
        role="heading"
        aria-level={3}
      >
        {title}
      </div>
      <div
        className="RecommendationModalCardMobileList"
        onDragStart={(event) => event.preventDefault()}
        ref={listRef}
        {...scroll}
      >
        {products.map((item, index) => {
          const { id, name, price, count, limit } = describe(item);
          const position = index + 1;
          const value = Math.max(0, Number(count) || 0);
          return (
            <div
              className={`RecommendationModalCardMobileItem${value ? ' RecommendationModalCardMobileItemSelected' : ''}`}
              data-selected={value > 0}
              key={id ?? index}
              role="group"
              aria-label={name}
              aria-description={value ? `В корзине: ${value}` : undefined}
            >
              <button
                className="RecommendationModalCardMobileOpen"
                type="button"
                aria-label={`Открыть блюдо «${name}»`}
                onClick={(event) => onSelect(item, event, position)}
              >
                <span className="RecommendationModalCardMobileImage">
                  {renderImage(item)}
                </span>
                <span className="RecommendationModalCardMobileInfo">
                  <span className="RecommendationModalCardMobileName">
                    <span>{name}</span>
                  </span>
                </span>
              </button>
              <RecommendationAction
                name={name}
                price={price}
                value={value}
                max={limit ?? max ?? itemQuantityLimit(Number(id))}
                onChange={(next, event) =>
                  onChange(item, next, value, event, position)
                }
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
