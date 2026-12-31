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
    | { promo_action: 1; city_id?: string | number; name: string }
    | {
        promo_action: 2;
        city_id?: string | number;
        name: string;
        items_add: ProductItem[];
      }
    | {
        promo_action: 3;
        city_id?: string | number;
        name: string;
        items_on_price: ProductItem[];
      };
  items: ProductItem[];
}
