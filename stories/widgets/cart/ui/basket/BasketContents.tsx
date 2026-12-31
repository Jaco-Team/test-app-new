import type { ReactNode } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  ExpandMoreIcon,
  Typography,
} from '@/site/shared/ui/PageMaterial';
import { QuantityControl } from '@stories/shared/ui/quantity-control/QuantityControl';
import { productPrice } from '@stories/entities/product/model/productInfo';

interface RowProps {
  name: string;
  image: ReactNode;
  subtotal: number;
  quantity: number;
  locked?: boolean;
  promoPrice?: number;
  mobile: boolean;
  last: boolean;
  limit?: number;
  onChange: (value: number) => void;
}

export function BasketRow({
  name,
  image,
  subtotal,
  quantity,
  locked,
  promoPrice,
  mobile,
  last,
  limit,
  onChange,
}: RowProps) {
  const info = (
    <>
      <span className="spanName">{name}</span>
      <div>
        <span
          className={
            promoPrice !== undefined ? 'spanCount promoInfo' : 'spanCount'
          }
        >
          {productPrice(String(subtotal))}
        </span>
        {promoPrice !== undefined && (
          <span className="spanPromo">
            {locked && 'По акции за '}
            {productPrice(String(promoPrice))}
          </span>
        )}
      </div>
    </>
  );
  const controls = (
    <QuantityControl
      name={name}
      value={quantity}
      limit={limit}
      disabled={locked}
      holdToClear
      onChange={onChange}
    />
  );
  return mobile ? (
    <div
      className="CartItems"
      style={{
        borderBottom: last
          ? 'none'
          : '0.17094017094017vw solid rgba(0,0,0,0.1)',
      }}
    >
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

export function EmptyBasket({
  onReturn,
  focus = false,
}: {
  onReturn: () => void;
  focus?: boolean;
}) {
  return (
    <div className="story-cart-empty" role="status">
      Пока пусто
      <Button autoFocus={focus} onClick={onReturn}>
        В меню
      </Button>
    </div>
  );
}

interface ContentsProps {
  mobile: boolean;
  main: ReactNode[];
  utensils: ReactNode[];
  empty?: ReactNode;
  children?: ReactNode;
}

export function BasketContents({
  mobile,
  main,
  utensils,
  empty,
  children,
}: ContentsProps) {
  const title = 'Не забудьте про приборы';
  return (
    <>
      <Accordion
        style={
          mobile && !main.length
            ? { marginBottom: '3.4188034188034vw' }
            : undefined
        }
        className={mobile ? 'CartItemDopText_accordion' : 'dopText_accordion'}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography>Об аллергенах</Typography>
        </AccordionSummary>
        <AccordionDetails>
          Блюда могут содержать ингредиенты, обладающие аллергенными свойствами.
          Если у вас есть аллергия на какой-либо продукт, пожалуйста, уточняйте
          состав в меню или на кассе. Обратите внимание, что мы не можем
          исключить или заменить ингредиенты, но с удовольствием поможем выбрать
          блюдо с подходящим составом.
        </AccordionDetails>
      </Accordion>
      {empty ? (
        empty
      ) : (
        <>
          {mobile ? (
            main
          ) : (
            <table className="TableMini TableMiniMain">
              <tbody>{main}</tbody>
            </table>
          )}
          {utensils.length > 0 &&
            (mobile ? (
              <>
                <div className="CartItemDopText CartExtrasHeading">
                  <span>{title}</span>
                </div>
                {utensils}
              </>
            ) : (
              <table className="TableMini TableMiniDops">
                <tbody>
                  <tr className="dopText CartExtrasHeading">
                    <th colSpan={2}>{title}</th>
                  </tr>
                  {utensils}
                </tbody>
              </table>
            ))}
          {children}
        </>
      )}
    </>
  );
}
