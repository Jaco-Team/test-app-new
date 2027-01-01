type Id = string | number;

export interface CheckoutPolicy {
  pickup_online: boolean;
  preorder_online: boolean;
  sbp: boolean;
}

export type OrderTime = {
  dow?: Id;
  name?: string;
  date?: string;
  time?: string;
  text?: string;
  id?: Id;
};

interface PromotionLimits {
  promo_conditions?: Id;
  promo_count_cart?: Id;
  promo_conditions_cat?: Id[];
  promo_type_cat?: Id;
  promo_con_summ?: Id;
  promo_con_count?: Id;
  date?: { min?: string; max?: string };
  time?: { min: Id; max: Id };
  summ?: { min: Id; max: Id };
  dows?: Record<number, Id>;
  type_order?: Id;
  only_site?: Id;
  only_kassa?: Id;
  items?: Id[];
  free_drive?: Id;
  point_id?: Id;
}
// В акциях цена приходит и строкой, даже когда в каталоге это число.
type PromotionItem = {
  id?: Id;
  item_id?: Id;
  name?: string;
  img_app?: string;
  price?: number | string;
  count?: number | string;
};
export interface Promotion {
  limits?: PromotionLimits;
  sale?:
    | { cat_sale?: Id; count_sale?: Id; type_price?: Id; sale_action?: Id[] }
    | [];
  items_add?: PromotionItem[];
  items_on_price?: PromotionItem[];
  st?: boolean;
  id?: Id;
  promo_name?: string;
  promo_text?: { true?: string; false?: string };
  text?: string;
  status_promo?: boolean;
  promo_action?: Id;
  count_action?: Id;
}
