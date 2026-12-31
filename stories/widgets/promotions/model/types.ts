import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';

export interface Promotion {
  id: string;
  slug: string;
  title: string;
  img: string;
  mobileImg: string;
  webp?: string;
  mobileWebp?: string;
  text: string;
  promoCode?: string;
  info?:
    | { promo_action: 1; name: string }
    | { promo_action: 2; name: string; items_add: ProductItem[] }
    | { promo_action: 3; name: string; items_on_price: ProductItem[] };
  items: ProductItem[];
}
