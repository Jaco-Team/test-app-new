import { useState, type ComponentProps, type ReactNode } from 'react';
import { sampleProduct } from '@stories/entities/product/model/fixtures';
import { ProductSample } from '@stories/entities/product/ui/product-card/ProductSample';
import { RecommendationAction } from '@stories/entities/product/ui/product-modal/Recommendations';
import {
  CloseButton,
  SiteButton,
} from '@/storefront/shared/ui/button/SiteButton';
import './RecommendationSamples.scss';

type Action = (label: string) => void;

export interface ButtonExample {
  title: string;
  label: string;
  code: string;
  measure?: boolean;
  sidebarOnly?: boolean;
  target?: 'minus' | 'plus';
  unavailable?: string;
  render: (disabled: boolean, onAction?: Action) => ReactNode;
}

function action(
  title: string,
  label: string,
  variant: ComponentProps<typeof SiteButton>['variant']
): ButtonExample {
  return {
    title,
    label,
    measure: true,
    code: 'SiteButton · ' + variant,
    render: (disabled, onAction) => (
      <SiteButton
        variant={variant}
        disabled={disabled}
        onClick={() => onAction?.(label)}
      >
        {label}
      </SiteButton>
    ),
  };
}

const roll = sampleProduct('33');
const platter = sampleProduct('172');

const fries = sampleProduct('83');

function RecommendationSample({ initial }: { initial: number }) {
  const [value, setValue] = useState(initial);
  return (
    <div
      className="RecommendationModalCardMobile ds-recommendation-action"
      data-recommendation-variant="product"
    >
      <div
        className={
          'RecommendationModalCardMobileItem' +
          (value ? ' RecommendationModalCardMobileItemSelected' : '')
        }
      >
        <RecommendationAction
          name={fries.name}
          price={fries.price}
          value={value}
          onChange={setValue}
        />
      </div>
    </div>
  );
}

// Одна и та же кнопка для сравнения состояний и для интерактивного примера.
export const examples = {
  primary: action('Основная', 'Остаться', 'primary'),
  secondary: action('Вторичная', 'Выйти', 'secondary'),
  text: action('Текстовая', 'Изменить заказ', 'text'),
  checkout: {
    ...action('Боковая корзина', 'Оформить заказ', 'checkout'),
    sidebarOnly: true,
  },
  confirm: action('Форма заказа', 'Проверить заказ', 'primary'),
  close: {
    title: 'Закрытие окна',
    label: 'Закрыть',
    measure: true,
    code: 'CloseButton',
    render: (disabled, onAction) =>
      disabled ? null : (
        <CloseButton
          className="ds-close-sample"
          onClick={() => onAction?.('Закрыть')}
        />
      ),
  },
  price: {
    title: 'Только цена',
    label: 'Добавить товар по цене',
    code: 'ProductAction · control',
    render: (disabled) => <ProductSample item={roll} disabled={disabled} />,
  },
  textPrice: {
    title: 'Текст и цена',
    label: 'В корзину за указанную цену',
    code: 'ProductAction · cta_text_price',
    render: (disabled) => (
      <ProductSample
        item={roll}
        ctaVariant="cta_text_price"
        disabled={disabled}
      />
    ),
  },
  minus: {
    title: 'Уменьшение',
    label: 'Уменьшить количество',
    code: 'QuantityControl',
    target: 'minus',
    unavailable: 'При нуле снова видна цена',
    render: (disabled) =>
      disabled ? null : <ProductSample item={platter} initialCount={2} />,
  },
  counter: {
    title: 'Счётчик',
    label: 'Увеличить количество',
    code: 'QuantityControl',
    target: 'plus',
    render: (disabled) => (
      <ProductSample item={platter} initialCount={disabled ? 99 : 1} />
    ),
  },
  recommendationPrice: {
    title: 'Цена в ленте',
    label: 'Добавить рекомендацию',
    code: 'RecommendationAction',
    render: (disabled) =>
      disabled ? null : <RecommendationSample initial={0} />,
  },
  recommendationMinus: {
    title: 'Уменьшить «−»',
    label: 'Уменьшить количество',
    code: 'RecommendationAction',
    target: 'minus',
    unavailable: 'При нуле снова видна цена',
    render: (disabled) =>
      disabled ? null : <RecommendationSample initial={1} />,
  },
  recommendationPlus: {
    title: 'Увеличить «+»',
    label: 'Увеличить количество',
    code: 'RecommendationAction',
    target: 'plus',
    render: (disabled) => <RecommendationSample initial={disabled ? 99 : 1} />,
  },
} satisfies Record<string, ButtonExample>;

export const groups: {
  title: string;
  note: string;
  examples: ButtonExample[];
}[] = [
  {
    title: 'Действия',
    note: 'При нажатии у основной кнопки меняется тень. У вторичной кнопки нажатие выглядит как наведение. У текстовой оба состояния совпадают с обычным.',
    examples: [examples.primary, examples.secondary, examples.text],
  },
  {
    title: 'Корзина и диалоги',
    note: 'Пустая корзина блокирует оформление. Кнопка закрытия окна всегда доступна.',
    examples: [examples.checkout, examples.confirm, examples.close],
  },
  {
    title: 'Добавление товара',
    note: 'Варианты добавления и увеличения количества. При 99 порциях кнопка «+» недоступна.',
    examples: [examples.price, examples.textPrice, examples.counter],
  },
  {
    title: 'Количество',
    note: 'Слева меняется состояние «−», справа «+». В корзине удержание «−» удаляет всю строку.',
    examples: [examples.minus, examples.counter],
  },
  {
    title: 'Рекомендации',
    note: 'Цена добавляет одну порцию. При нажатии на «−» у последней порции снова появляется цена. При 99 порциях кнопка «+» недоступна.',
    examples: [
      examples.recommendationPrice,
      examples.recommendationMinus,
      examples.recommendationPlus,
    ],
  },
];
