import { useState, type ReactNode } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { QuantityControl } from '@stories/shared/ui/quantity-control/QuantityControl';
import { productPrice } from '@stories/entities/product/model/productInfo';
import { Recommendations } from '@stories/entities/product/ui/product-modal/Recommendations';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import type { Cart, CartLine } from '../../model/summary';

type Edit = (id: string, value: number) => void;

interface RowProps {
  line: CartLine;
  mobile: boolean;
  last: boolean;
  limit: number;
  onChange: Edit;
}

// Одна логика для rowPC и cartItemsMobile, разметка соответствует стилям обеих версий.
function Row({ line: { product, quantity, subtotal, locked, promoPrice }, mobile, last, limit, onChange }: RowProps) {
  const { id, name, img_app, price } = product;
  const image = <img alt={name} src={img_app} loading="lazy" />;
  const info = (
    <>
      <span className="spanName">{name}</span>
      <div>
        <span className={promoPrice !== undefined ? 'spanCount promoInfo' : 'spanCount'}>{productPrice(quantity ? String(subtotal) : price)}</span>
        {promoPrice !== undefined && <span className="spanPromo">{locked && 'По акции за '}{productPrice(String(promoPrice))}</span>}
      </div>
    </>
  );
  const controls = (
    <QuantityControl name={name} value={quantity} limit={limit} disabled={locked} holdToClear
      onChange={value => onChange(id, value)} />
  );
  return mobile ? (
    <div className="CartItems" style={{ borderBottom: last ? 'none' : '0.17094017094017vw solid rgba(0,0,0,0.1)' }}>
      <div className="CartItemsImg">{image}</div>
      <div className="CartItemsName">{info}</div>
      <div className="CartItemsButton">{controls}</div>
    </div>
  ) : (
    <tr className={last ? 'basketRow last' : 'basketRow'}>
      <td className="CellPic">{image}</td>
      <td className="CellName">{info}</td>
      <td className="CellButton">{controls}</td>
    </tr>
  );
}

interface RowsProps {
  cart: Cart;
  mobile: boolean;
  onChange: Edit;
}

export function rows(lines: CartLine[], { cart, mobile, onChange }: RowsProps) {
  return lines.map((line, index) => (
    <Row key={line.product.id + (line.locked ? '-promo' : '')} line={line} mobile={mobile} last={index === lines.length - 1 && (!mobile || lines !== cart.utensils)}
      limit={cart.max[line.product.id] ?? 99} onChange={onChange} />
  ));
}

interface BasketRowsProps extends RowsProps {
  onSelect: (id: string) => void;
  recommendations?: ProductItem[];
  empty: ReactNode;
}

export function BasketRows(props: BasketRowsProps) {
  const { cart, mobile, onChange, onSelect, recommendations = [], empty } = props;
  // Как в getCartRecommendations, фиксируем исключения при открытии. После добавления
  // карточка остаётся в ленте, чтобы на ней можно было изменить количество.
  const [excluded] = useState(() => new Set([
    ...Object.keys(cart.counts),
    ...cart.utensils.map(({ product }) => product.id),
    ...cart.sauces.map(({ product }) => product.id),
  ]));
  const recommended = recommendations.filter(({ id }) => !excluded.has(id)).slice(0, mobile ? 6 : 8);
  const main = rows(cart.dishes, props);
  const utensils = rows(cart.utensils, props);
  const title = 'Не забудьте про приборы';
  const suggestions = (products: ProductItem[], heading: string) => {
    if (!products.length) return null;
    const list = <Recommendations variant="cart" title={heading} products={products} onChange={onChange} onSelect={onSelect} />;
    return mobile ? list : <div className="basketRecommendations">{list}</div>;
  };
  return (
    <>
      <Accordion style={mobile && !main.length ? { marginBottom: '3.4188034188034vw' } : undefined}
        className={mobile ? 'CartItemDopText_accordion' : 'dopText_accordion'}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography>Об аллергенах</Typography></AccordionSummary>
        <AccordionDetails>
          Блюда могут содержать ингредиенты, обладающие аллергенными свойствами. Если у вас есть аллергия на какой-либо продукт, пожалуйста, уточняйте состав в меню или на кассе. Обратите внимание, что мы не можем исключить или заменить ингредиенты, но с удовольствием поможем выбрать блюдо с подходящим составом.
        </AccordionDetails>
      </Accordion>
      {!cart.count && empty ? empty : (
        <>
          {mobile ? main : <table className="TableMini TableMiniMain"><tbody>{main}</tbody></table>}
          {utensils.length > 0 && (mobile ? (
            <><div className="CartItemDopText CartExtrasHeading"><span>{title}</span></div>{utensils}</>
          ) : (
            <table className="TableMini TableMiniDops">
              <tbody><tr className="dopText CartExtrasHeading"><th colSpan={2}>{title}</th></tr>{utensils}</tbody>
            </table>
          ))}
          {suggestions(cart.sauces.map(({ product }) => product), 'Добавим соусы и приправы?')}
          {suggestions(recommended, 'Подобрали для вас')}
        </>
      )}
    </>
  );
}
