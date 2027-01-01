import type { Promotion } from '../../../shared/model/checkout';

type Id = string | number;

// Только поля для цены и отображения строки. Состояние сессии, виджет и API сюда не входят.
type ItemDetails = {
  name?: string;
  type?: Id;
  cat_name?: string;
  cat_id?: Id;
  category_id?: Id;
  img_app?: string;
};

export type CatalogPrice = ItemDetails & { id: Id; price: number };

type Quantity = ItemDetails & { item_id: Id; count: number };

// Новая позиция приходит с ценой каталога, повторный расчёт — с базовой ценой строки.
export type PriceItem = Quantity & { disabled?: false } & (
    | { price: number; one_price?: number }
    | { one_price: number; price?: number }
  );

type PricedLine = Quantity & { one_price: number; all_price: number };

export type CartLine = PricedLine & {
  disabled?: false;
  new_one_price?: number;
};

// Стоимость всей подарочной строки задаёт промокод.
export type GiftLine = PricedLine & { disabled: true };

export type PromoResult = { st: boolean; text: string };

export interface PricingInput {
  items: PriceItem[];
  allItems: CatalogPrice[];
  typeOrder: 'dev' | 'pic';
  orderPic?: { id?: Id } | 0 | null;
  orderAddr: { point_id?: Id; free_drive?: number; sum_div?: number } | null;
}

export interface TotalsInput extends PricingInput {
  itemsOffDops: (CartLine | GiftLine)[];
  dopListCart: Pick<CartLine, 'item_id' | 'count' | 'one_price'>[];
  allPrice: number;
  checkPromo: PromoResult | null;
  promoInfo: Promotion | null;
  free_drive: number;
  typePay: { id: string } | null;
}
