import type { Promotion } from '../../../shared/model/checkout';

type Id = string | number;

// Только поля для цены и отображения строки. Состояние сессии, виджет и API сюда не входят.
export interface PriceItem {
  id?: Id;
  item_id?: Id;
  name?: string;
  price?: number;
  one_price?: number;
  count?: number;
  type?: Id;
  cat_name?: string;
  cat_id?: Id;
  category_id?: Id;
  all_price?: number;
  img_app?: string;
  disabled?: boolean | Id;
}

export type PromoResult = { st: boolean; text: string };

export interface PricingInput {
  items: PriceItem[];
  allItems: PriceItem[];
  typeOrder: 'dev' | 'pic';
  orderPic?: { id?: Id } | 0 | null;
  orderAddr: { point_id?: Id; free_drive?: number; sum_div?: number } | null;
}

export interface TotalsInput extends PricingInput {
  itemsOffDops: PriceItem[];
  dopListCart: PriceItem[];
  allPrice: number;
  checkPromo: PromoResult | null;
  promoInfo: Promotion | null;
  free_drive: number;
  typePay: { id: string } | null;
}
