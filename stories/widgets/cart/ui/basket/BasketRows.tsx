import { useState, type ReactNode } from 'react';
import {
  BasketRow,
  BasketContents,
} from '@/storefront/widgets/cart/ui/basket/BasketContents';
import { Recommendations } from '@stories/entities/product/ui/product-modal/Recommendations';
import type { ProductItem } from '@/storefront/entities/product';
import type { Cart, CartLine } from '../../model/summary';

type Edit = (id: string, value: number) => void;

interface RowsProps {
  cart: Cart;
  mobile: boolean;
  onChange: Edit;
}

export function rows(lines: CartLine[], { cart, mobile, onChange }: RowsProps) {
  return lines.map((line, index) => (
    <BasketRow
      key={line.product.id + (line.locked ? '-promo' : '')}
      mobile={mobile}
      name={line.product.name}
      image={
        <img
          alt={line.product.name}
          src={line.product.img_app}
          loading="lazy"
        />
      }
      quantity={line.quantity}
      subtotal={line.quantity ? line.subtotal : Number(line.product.price)}
      locked={line.locked}
      promoPrice={line.promoPrice}
      last={index === lines.length - 1 && (!mobile || lines !== cart.utensils)}
      limit={cart.max[line.product.id] ?? 99}
      onChange={(value) => onChange(line.product.id, value)}
    />
  ));
}

interface BasketRowsProps extends RowsProps {
  onSelect: (id: string) => void;
  recommendations?: ProductItem[];
  empty: ReactNode;
}

export function BasketRows(props: BasketRowsProps) {
  const {
    cart,
    mobile,
    onChange,
    onSelect,
    recommendations = [],
    empty,
  } = props;
  // Как в getCartRecommendations, фиксируем исключения при открытии. После добавления
  // карточка остаётся в ленте, чтобы на ней можно было изменить количество.
  const [excluded] = useState(
    () =>
      new Set([
        ...Object.keys(cart.counts),
        ...cart.utensils.map(({ product }) => product.id),
        ...cart.sauces.map(({ product }) => product.id),
      ])
  );
  const recommended = recommendations
    .filter(({ id }) => !excluded.has(id))
    .slice(0, mobile ? 6 : 8);
  const main = rows(cart.dishes, props);
  const utensils = rows(cart.utensils, props);
  const suggestions = (products: ProductItem[], heading: string) => {
    if (!products.length) return null;
    const list = (
      <Recommendations
        variant="cart"
        title={heading}
        products={products}
        onChange={onChange}
        onSelect={onSelect}
      />
    );
    return mobile ? list : <div className="basketRecommendations">{list}</div>;
  };
  return (
    <BasketContents
      mobile={mobile}
      main={main}
      utensils={utensils}
      empty={!cart.count && empty}
    >
      {suggestions(
        cart.sauces.map(({ product }) => product),
        'Добавим соусы и приправы?'
      )}
      {suggestions(recommended, 'Подобрали для вас')}
    </BasketContents>
  );
}
