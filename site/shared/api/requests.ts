type Id = string | number;
type City = { city_id: Id };
type Account = City & { user_id: Id };
type Order = { order_id: Id; point_id: Id };
type Session = { token: string };
type Phone = { number: string; isSpecialUser?: boolean; intent?: string };
type CodeRequest = Phone & { delivery_channel: string; token?: string };
type Address = City &
  Session & {
    street: string;
    pd: string;
    domophome: number;
    et: string;
    kv: string;
    comment: string;
    is_main: number;
    nameAddr?: string;
  };
type Checkout = City &
  Session & {
    cart: string;
    typePay: string;
    point_id?: Id;
    dateTimeOrder: string;
    promoName: string;
    comment: string;
    free_drive: number;
    sdacha: Id;
    ytoken: string;
    rtoken: number;
    vid?: string;
    sid?: string;
    checkout_guard?: 1;
    cart_hash?: string;
    order_attempt_id?: string;
    checkout_id?: string;
    payment_flow_id?: string;
    payment_confirmation?: 'redirect' | 'embedded';
  } & ({ typeOrder: 1; addr?: never } | { typeOrder: 0; addr: string });
type Recommendation = Account & {
  action: string;
  surface: string;
  platform: string;
  item_id: Id;
  point_id: number;
} & ({ cart: string; limit: number } | { uuid: string; position: number });

export type RequestOptions = {
  __timeoutMs?: number;
  __retryAttempts?: number;
  __disableRetry?: boolean;
  __forceRetry?: boolean;
  __background?: boolean;
  __preserveErrorText?: boolean;
};

// Поля до сериализации. Управляющие параметры клиент удаляет перед подписью.
type Endpoint<Module extends string, Fields> = {
  module: Module;
  fields: Fields;
};

export interface RequestByAction {
  get_page_info: Endpoint<
    'home' | 'akcii' | 'contacts' | 'profile' | 'promokody' | 'zakazy',
    City & { page: string; catalog_mode?: 'compact' | 'none' | 'menu' }
  >;
  get_sitemap: Endpoint<'home', City>;
  get_banners: Endpoint<'home', City & { token: string | null }>;
  get_banner_one: Endpoint<
    'home',
    City & { name: string; token: string | null }
  >;
  get_items_cat: Endpoint<'home', City>;
  get_item: Endpoint<'home', City & { item_id: Id; cart: string }>;
  get_addr_zone_web: Endpoint<'contacts' | 'cart', City>;
  get_point_list: Endpoint<'cart', City>;
  get_date_pred: Endpoint<'cart', Record<never, never>>;
  get_times_pred: Endpoint<
    'cart',
    { date: string; point_id?: Id; type_order: number; cart: string }
  >;
  get_my_saved_addr: Endpoint<'cart', City & Session>;
  get_promo: Endpoint<'cart', City & { promo_name: string }>;
  check_my_cart: Endpoint<'cart', Checkout>;
  get_order_attempt: Endpoint<
    'cart',
    City & Session & { order_attempt_id: string }
  >;
  create_order_pre: Endpoint<'cart', Checkout>;
  order_true: Endpoint<'cart', Order & Session>;
  confirm_paid_order: Endpoint<'cart', Order & Session>;
  retry_sbp_payment: Endpoint<
    'cart',
    Order & { payment_flow_id: string; token?: string }
  >;
  check_profile: Endpoint<'auth', Phone & { cod: string }>;
  site_login: Endpoint<'auth', Phone & { pwd?: string }>;
  check_token: Endpoint<'auth', Session>;
  create_profile: Endpoint<'auth', CodeRequest>;
  sendsmsrp: Endpoint<'auth', CodeRequest>;
  check_recovery_code: Endpoint<'auth', Phone & { cod: string }>;
  set_recovery_pwd: Endpoint<
    'auth',
    Phone & { reset_token: string; pwd: string }
  >;
  getYaLinkAuth: Endpoint<'auth', { city: string }>;
  checkAuthYandex: Endpoint<'auth', { code: string; isSpecialUser?: boolean }>;
  get_data_for_streets: Endpoint<'profile', City & { street_id?: Id }>;
  get_my_promos: Endpoint<'promokody', City & { user_id?: Id }>;
  get_my_info: Endpoint<'profile', Account>;
  get_my_count_orders_promos: Endpoint<'zakazy', Account>;
  get_my_orders_new_: Endpoint<'zakazy', Account>;
  update_user: Endpoint<'profile', Account & { user: string }>;
  get_order: Endpoint<'zakazy', Account & Order>;
  close_order: Endpoint<'zakazy', Order & { user_id: Id; ans: string }>;
  check_street: Endpoint<
    'profile',
    City & { street: string; pd: string; home: string }
  >;
  save_new_addr: Endpoint<'profile', Address>;
  update_addr: Endpoint<'profile', Address & { id: Id }>;
  del_my_addr: Endpoint<'profile', City & Session & { addr_id: Id }>;
  get_city_street_zone: Endpoint<'profile', City>;
  save_user_actions: Endpoint<
    'profile',
    Account & { user_token: string; event: string; data: string }
  >;
  save_user_actions_rec: Endpoint<'profile', Recommendation>;
  set_security_notice_read: Endpoint<
    'profile',
    Account & { notice_id: string }
  >;
  get_form: Endpoint<'client_feedback', Order & Session>;
  submit_feedback: Endpoint<
    'client_feedback',
    Order & Session & { responses: string }
  >;
}

export type ApiAction = keyof RequestByAction;
export type ActionRequest<K extends ApiAction> = {
  [A in K]: { type: A } & RequestByAction[A]['fields'] & RequestOptions;
}[K];

// В старом протоколе проверка оплаты СБП передаёт только два идентификатора.
export type ApiRequest =
  ActionRequest<ApiAction> | (Order & { type?: never } & RequestOptions);

export type ApiModuleFor<R extends ApiRequest> = R extends {
  type: infer A extends ApiAction;
}
  ? RequestByAction[A]['module']
  : 'cart';
