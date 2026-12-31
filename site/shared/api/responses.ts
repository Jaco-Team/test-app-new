import type { SiteCity, SitePage } from '../model/siteTypes';
import type { ApiAction, ApiRequest } from './requests';
import type { OrderReviewFormData } from './orderReview';
import type {
  Address,
  AuthResult,
  Banner,
  CatalogPayload,
  Category,
  City,
  DeliveryZone,
  FooterLinks,
  Id,
  LocationPoint,
  OrderDetails,
  OrderRecord,
  OrderTime,
  Product,
  ProfilePromotion,
  Promotion,
  RecommendationResult,
  SecurityNotice,
  Tag,
  UserProfile,
} from './models';

export interface ApiStatus {
  st?: boolean;
  transport_error?: boolean;
  text?: string;
  status?: string;
  error_code?: string;
}

export type PageData = SitePage & {
  id?: Id;
  name?: string;
  link?: string;
  category_id?: Id;
  link_vk?: string;
};
export type CatalogCategory = Category;
type PageResult = Partial<CatalogPayload> & {
  page?: PageData;
  links?: FooterLinks;
  cities?: SiteCity[];
  city?: string;
  cats?: Category[];
  headerCategories?: Category[];
  tags?: Tag[];
  category?: string;
  act_name?: string;
  schema?: unknown;
  initialCatalog?: ReturnType<
    typeof import('../lib/initialCatalog').initialCatalog
  >;
};
export type AuthResponse = ApiStatus &
  AuthResult & {
    type?: string;
    code_sent?: boolean;
    sms_fallback?: boolean;
    channel_selection_required?: boolean;
    reset_token?: string;
    retry_after?: Id;
  };
type Payment = {
  order_id?: Id;
  payment_order?: OrderRecord;
  check?: OrderDetails;
  pay?: {
    pay?: {
      confirmation?: { confirmation_token?: string; confirmation_url?: string };
    };
  };
  confirmation_url?: string;
  checkout_attempt?: string;
};
type Locations = {
  zones?: DeliveryZone[];
  points?: LocationPoint[];
  this_info?: { xy?: number[] };
  city_center?: number[];
};
type SitemapCategory = Category & { parent_cat?: SitemapCategory[] };

// Общий транспорт читает только поля статуса и телеметрии.
export type TransportResponse = ApiStatus &
  Payment &
  Pick<AuthResponse, 'channel_selection_required' | 'type'>;

interface ResponseByAction {
  get_page_info: PageResult;
  get_sitemap: { pages?: PageData[]; category?: SitemapCategory[] };
  get_banners: { banners?: Banner[] };
  get_banner_one: { banner?: Banner };
  get_items_cat: { main_cat?: Category[]; items?: Category[] };
  get_item: Product;
  get_addr_zone_web: Locations;
  get_point_list: { points?: LocationPoint[] };
  get_date_pred: OrderTime[];
  get_times_pred: OrderTime[];
  get_my_saved_addr: Address[];
  get_promo: Promotion;
  create_order_pre: Payment;
  order_true: Payment;
  confirm_paid_order: Payment;
  retry_sbp_payment: Payment;
  check_profile: AuthResponse;
  site_login: AuthResponse;
  check_token: AuthResponse;
  create_profile: AuthResponse;
  sendsmsrp: AuthResponse;
  check_recovery_code: AuthResponse;
  set_recovery_pwd: AuthResponse;
  getYaLinkAuth: { link?: string };
  checkAuthYandex: AuthResponse;
  get_data_for_streets: {
    city?: Id;
    cities?: City[];
    zones?: DeliveryZone[];
    streets?: Address[];
    this_info?: Address;
    city_center?: number[];
  };
  get_my_promos: {
    active_list?: ProfilePromotion[];
    old_list?: ProfilePromotion[];
  };
  get_my_info: {
    user?: UserProfile;
    streets?: Address[];
    security_notice?: SecurityNotice;
  };
  get_my_count_orders_promos: { count_orders?: Id; count_promo?: Id };
  get_my_orders_new_: { order_list?: OrderRecord[] };
  update_user: ApiStatus;
  get_order: OrderDetails;
  close_order: ApiStatus;
  check_street: { addrs?: Address[] };
  save_new_addr: { addr?: Address };
  update_addr: ApiStatus;
  del_my_addr: ApiStatus;
  get_city_street_zone: { streets?: Address[]; zones?: DeliveryZone[] };
  save_user_actions: ApiStatus;
  save_user_actions_rec: Partial<RecommendationResult> &
    Pick<Product, 'uuid' | 'rec_id' | 'items'>;
  set_security_notice_read: ApiStatus;
  get_form: OrderReviewFormData;
  submit_feedback: { already_existed?: boolean };
}

type WithStatus<T> = T extends readonly unknown[]
  ? T | ApiStatus
  : T & ApiStatus;
export type ApiResult<R extends ApiRequest> = R extends {
  type: 'get_page_info';
  page: 'info';
}
  ? ApiStatus & { page?: FooterLinks }
  : R extends { type: infer K extends ApiAction }
    ? WithStatus<ResponseByAction[K]>
    : ApiStatus & Payment;
