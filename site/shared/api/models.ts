import type {
  CheckoutPolicy,
  Promotion,
} from '@/storefront/shared/model/checkout';
export type {
  CheckoutPolicy,
  OrderTime,
  Promotion,
} from '@/storefront/shared/model/checkout';
import type ymaps from 'yandex-maps';

// Поля API с идентификатором могут приходить строкой или числом.
export type Id = string | number;
export interface City {
  id?: Id;
  link?: string;
  name?: string;
}
export interface Tag {
  id?: Id;
  name?: string;
}
export interface UserProfile {
  checkout_policy?: CheckoutPolicy;
  date_bir_y?: string;
  date_bir?: string;
  id?: Id;
  login?: string;
  name?: string;
  fam?: string;
  mail?: string;
  spam?: Id;
  date_bir_d?: string;
  date_bir_m?: string;
  date_bir_full?: string;
}
export interface AuthResult {
  is_sms?: boolean | Id;
  name?: string;
  token?: string;
  user?: UserProfile;
}
export type SecurityNotice = {
  pending?: boolean;
  id?: Id;
  user_id?: Id;
  text?: string;
};
export type FooterLinks = Record<string, string>;
export interface Product {
  st?: boolean;
  is_show?: Id;
  show_site?: Id;
  category_id?: Id;
  disabled?: boolean | Id;
  new_one_price?: number;
  all_price?: number;
  issued_position?: number;
  is_hit?: Id;
  is_new?: Id;
  is_updated?: Id;
  tmp_desc?: string;
  marc_desc?: string;
  marc_desc_full?: string;
  kkal?: Id;
  protein?: Id | null;
  fat?: Id;
  carbohydrates?: Id;
  items?: Product[];
  max_count?: number;
  count_in_cart?: number;
  dop_item_id?: Id;
  type?: Id;
  id?: Id;
  item_id?: Id;
  name?: string;
  link?: string;
  img_app?: string;
  price?: number;
  one_price?: number;
  count?: number;
  cat_id?: Id;
  cat_name?: string;
  count_part_new?: Id;
  count_part?: Id;
  weight?: number;
  size_pizza?: Id;
  reason?: string;
  score?: number;
  components?: unknown;
  recommendations?: Product[];
  tags?: Id[];
  rec_uuid?: string;
  uuid?: string;
  rec_id?: string;
}
// В каталоге цена может быть строкой, в расчёте заказа суммы уже целые.
export type CatalogProduct = Pick<Product, 'cat_id' | 'tags' | 'img_app'> & {
  name: string;
  id: Id;
  price: number | string;
};
export type CartProduct = {
  id: Id;
  count: number | string;
  price: number | string;
};
export type GiftProduct = ({ item_id: Id } | { id: Id }) & {
  count: number | string;
};

export interface Category {
  main_name?: string;
  short_name?: string;
  id?: Id;
  parent_id?: Id;
  name?: string;
  main_id?: Id;
  main_link?: string;
  link?: string;
  items?: Product[];
  cats?: Category[];
}
// После декодирования полного или компактного каталога цены и лимиты числовые.
export type CartCatalogItem = Pick<
  Product,
  | 'name'
  | 'img_app'
  | 'link'
  | 'tags'
  | 'cat_id'
  | 'cat_name'
  | 'category_id'
  | 'type'
  | 'is_show'
  | 'show_site'
  | 'is_hit'
  | 'is_new'
  | 'is_updated'
> & { id: Id; price: number };
export type UtensilRule = { item_id: Id; dop_item_id: Id; max_count: number };
export type ExtraOption = { id: Id; price?: number | string };
export type Extras = ExtraOption[] | Record<string, ExtraOption[]>;
export interface CatalogPayload {
  all_items: CartCatalogItem[];
  free_items?: UtensilRule[];
  need_dop?: Extras;
}
export interface Banner {
  title?: string;
  city_id?: Id;
  text?: string;
  promo_name?: string;
  img?: string;
  is_active_home?: Id;
  is_active_actii?: Id;
  is_active?: Id;
  seo_title?: string;
  seo_desc?: string;
  type_illustration?: 'image' | 'video';
  id?: Id;
  name?: string;
  link?: string;
  item?: Product[];
  typePromo?: number;
  actiItems?: Product[];
  info?: {
    name?: string;
    city_id?: Id;
    promo_action?: number;
    items_add?: Product[];
    items_on_price?: Product[];
  };
}
export type ProfilePromotion = Omit<Promotion, 'promo_text'> & {
  city_id?: Id;
  promo_action_text?: string;
  diff_days_text?: string;
  promo_text?: string;
};
export type RecommendationResult = {
  recommendations: Product[];
  rec_uuid: string;
  cart_experiment?: {
    item_id: number;
    position: number;
    experiment: string;
    variant: string;
  };
};
export interface OrderRef {
  order_id?: Id;
  point_id?: Id;
}
export interface OrderRecord extends OrderRef {
  recommendationExperiment?: ReturnType<
    typeof import('../lib/recommendations').validRecommendationExperiment
  >;
  year?: Id;
  status_order_?: Id;
  type_status?: Id;
  sum?: Id;
  del_date_time?: string;
  close_date_time?: string;
  is_preorder?: Id;
  city_name?: string;
  sum_div?: Id;
  this_status_order?: string;
  time_order?: string;
  date_time_order?: string;
  date_time_order_new?: string;
  max_time_order_time?: string;
  types?: Record<string, Id>;
  point_name?: string;
  street?: string;
  home?: string;
  kv?: string;
  max_time_order?: string;
  is_pred?: Id;
  xy?: number[];
  promo_name?: string;
  sdacha?: Id;
  comment?: string;
  online_pay?: Id;
  pic_info?: LocationPoint;
  street_info?: Address;
  type_pay?: Id;
  id?: Id;
  status_order?: Id;
  is_delete?: Id;
  sum_order?: Id;
  type_order_?: Id;
  type_order?: Id;
  date?: string;
  time?: string;
}
export interface OrderDetails {
  point_xy?: number[];
  order?: OrderRecord;
  order_items?: Product[];
  items_order?: Product[];
  items?: Product[];
}
export interface Address {
  street_id?: Id;
  addressLine?: string;
  domophome?: Id;
  addr_name?: string;
  city_name?: string;
  city_name_dop?: string;
  name_street?: string;
  id?: Id;
  street?: string;
  home?: string;
  pd?: string;
  et?: string;
  kv?: string;
  point_id?: Id;
  sum_div?: number;
  name?: string;
  city_id?: Id;
  city?: string;
  free_drive?: number;
  xy?: number[] | string;
  comment?: string;
  is_main?: Id;
}
export type StreetSuggestion = {
  name: string;
  title?: string;
  full?: { address?: { component?: { kind: string[]; name: string }[] } };
};
export interface LocationPoint {
  name_ru?: string;
  color?: string | null;
  id?: Id;
  name?: string;
  addr?: string;
  xy?: number[];
  point_id?: Id;
}
export type PolygonStyle = {
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  fillOpacity: number;
};
type Coordinates = { latitude: number; longitude: number };
export interface DeliveryZone {
  phone?: string;
  id?: Id;
  point_id?: Id;
  zone?: number[][][];
  zone_origin?: string;
  xy_center_map?: Coordinates;
  xy_point?: Coordinates;
  image?: string | ReturnType<typeof ymaps.templateLayoutFactory.createClass>;
  addr?: string;
  options?: PolygonStyle;
}
