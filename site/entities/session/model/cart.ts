import type { CartPorts } from './ports';
import type { CartLine, GiftLine } from '@/storefront/entities/cart';
import dayjs from 'dayjs';
import type {
  createPaidOrderConfirmation,
  PendingPayment,
} from '@/site/shared/lib/paidOrderConfirmation';
import type { StateCreator, StoreApi } from 'zustand';
import type {
  Id,
  TextChange,
  Product,
  CartCatalogItem,
  UtensilRule,
  Extras,
  CatalogPayload,
  PromoResult,
  Promotion,
  RecommendationAction,
  RecommendationResult,
  OrderDetails,
  Address,
  LocationPoint,
  DeliveryZone,
  MapCenter,
  OrderTime,
  PaymentMethod,
  PaymentAttempt,
  PaymentContext,
  PendingSbp,
  CheckoutWidget,
  OrderOptions,
  CreationResult,
} from './contracts';
import { createCartPayments } from './cartPayments';
import { createCartCheckout } from './cartCheckout';
import { createCartPromotions } from './cartPromotions';
import { createCartDelivery } from './cartDelivery';
import { createCartCatalog } from './cartCatalog';
import { createCartReorder } from './cartReorder';
import { createCartStorage } from './cartStorage';
import { createCartItems } from './cartItems';
import { createCartRecommendations } from './cartRecommendations';
import { createCartForm } from './cartForm';
import 'dayjs/locale/ru';

dayjs.locale('ru');

// В старых записях и истории заказов бывают id вместо item_id и строковое количество.
// До восстановления по каталогу цену и итог такой строки использовать нельзя.
type StoredLine = { id?: Id; item_id?: Id; count?: Id; name?: string };
type ExtraLine = CartCatalogItem & {
  id: number;
  item_id: number;
  count: number;
  one_price: number;
};

export type StoredCart = Partial<
  Pick<
    CartState,
    | 'cartRevision'
    | 'sdacha'
    | 'summDiv'
    | 'comment'
    | 'typePay'
    | 'orderPic'
    | 'orderAddr'
    | 'typeOrder'
    | 'dateTimeOrder'
  >
> & {
  items?: StoredLine[];
  checkoutOwner?: string;
  city?: { link?: string };
  updatedAt?: number;
};

export type CheckoutCart = Pick<
  PendingPayment,
  'cartVersion' | 'cartKey' | 'ownerKey' | 'city'
>;

export type PromoLookup = PromoResult & {
  reason?: 'unavailable' | 'stale';
  code?: string;
};
export interface CartState extends ReturnType<
  typeof createPaidOrderConfirmation
> {
  items: CartLine[];
  itemsOffDops: (CartLine | GiftLine)[];
  itemsWithPromo: GiftLine[];
  allItems: CartCatalogItem[];
  freeItems: UtensilRule[];
  cityExtras: CartCatalogItem[];
  needDops: Extras;
  dopListCart: ExtraLine[];
  itemsCount: number;
  allPrice: number;
  allPriceWithoutPromo: number | null;
  promoRequest: symbol | null;
  promoInfo: Promotion | null;
  checkPromo: PromoLookup | null;
  free_drive: number;
  checkNewOrder: OrderDetails | null;
  points?: LocationPoint[];
  zones: DeliveryZone[];
  center_map: MapCenter | null;
  cartMapRevision: number;
  cartMapLoadState: string;
  typeOrder: 'dev' | 'pic';
  datePreOrder: OrderTime[] | null;
  timePreOrder: OrderTime[] | null;
  orderAddr: Address | null;
  orderPic: LocationPoint | 0 | null;
  openModalBasket: boolean;
  openMenuCart: boolean;
  nameList: string | null;
  openDataTimePicker: boolean;
  openMapPoints: boolean;
  pointList: LocationPoint[];
  pointListCity: string;
  pointListLoadState: string;
  pointListRequestId: number;
  addrList: Address[];
  addressRequest: symbol | null;
  point_id: Id | null;
  dateTimeOrder: OrderTime | null;
  typePay: PaymentMethod | null;
  comment: string;
  summDiv: number;
  sdacha: Id;
  openPayForm: boolean;
  quoteReview: {
    changes: string[];
    total: number;
    finish(approve: boolean): void;
  } | null;
  openConfirmForm: boolean;
  dopListConfirm: ExtraLine[];
  DBClick: boolean;
  cart_is: string;
  promoName: string;
  pendingSbpOrder: PendingSbp | null;
  sbpPaymentState:
    | 'error'
    | 'pending'
    | 'succeeded'
    | 'idle'
    | 'canceled'
    | 'ready'
    | 'processing';
  sbpPaymentUrl: string | null;
  ya_metrik: Record<string, number>;
  global_checkout: CheckoutWidget | null;
  cardPaymentState:
    'complete' | 'loading' | 'error' | 'idle' | 'ready' | 'confirming';
  cardPaymentRevision: number;
  cardRenderTimer: ReturnType<typeof setTimeout> | null;
  retryCardPayment: (() => void) | null;
  cardHostedFallback: string | null;
  cardFormAttempt: PaymentAttempt | null;
  cardPreflightState:
    | 'loading'
    | 'error'
    | 'uncertain'
    | 'checking_order'
    | 'existing'
    | 'storage_error'
    | 'creating'
    | 'rejected'
    | 'idle'
    | 'hosted';
  cardScriptFailures: number;
  orderAttemptRetry: (() => void) | null;
  cardPreflightRetry: (() => void) | null;
  cardPreflightHosted: (() => void) | null;
  cardHostedUrl: string | null;
  cardPreflightMessage: string;
  cardEmbeddedContext: PaymentContext | null;
  cardHostedContext: PaymentContext | null;
  cardCheckoutAttemptActive: boolean;
  orderCreationInFlight: { token: string } | null;
  resetCardPreflight(): void;
  startHostedCardRedirect(): boolean;
  openMailForm: boolean;
  continueCheckoutAfterEmail: boolean;
  openDopsForm: boolean;
  cartUpdatedAt: number;
  cartRevision: string;
  cartStorageFailed: boolean;
  checkoutCart: CheckoutCart | null;
  pendingCatalogItems: CartLine[] | null;
  pendingCatalogCheckoutReset: boolean;
  suspendCartCatalog(options?: { checkoutReset: boolean }): void;
  captureCheckoutCart(token: string, city: string): CheckoutCart;
  cancelCardPayment(): void;
  payCardOnHostedPage(): Promise<CreationResult>;
  clearCheckoutData(opts?: { touch?: boolean; persist?: boolean }): void;
  resetCheckoutSession(previousToken?: string): void;
  restoreOwnedCheckout(): void;
  setDopsForm(active: boolean): void;
  setMailForm(active: boolean): void;
  setContinueCheckoutAfterEmail(active: boolean): void;
  getCartRecommendations(
    city?: Id,
    limit?: number
  ): Promise<RecommendationResult>;
  setConfirmForm(active: boolean): void;
  setPayForm(active: boolean): void;
  clearDataSdacha(sdacha?: Id): number;
  setSdacha(value: string): void;
  setSummDiv(summDiv: number): void;
  setTypeOrder(typeOrder: boolean): void;
  getCartLocalStorage(options?: { checkoutReset: boolean }): void;
  applyCityCatalog(
    catalog: CatalogPayload,
    options?: { checkoutReset: boolean }
  ): StoredLine[];
  setCartLocalStorage(opts?: {
    touch?: boolean;
    expected?: CheckoutCart;
  }): void;
  changeComment(event: string | TextChange): void;
  getInfoPromo(promoName: string, city: Id | null): Promise<PromoLookup>;
  setTypePay(typePay: PaymentMethod | null): void;
  setDataTimeOrder(dateTimeOrder: OrderTime): void;
  removeDeliveryAddress(id: Id): void;
  setAddrDiv(orderAddr: Address | null): void;
  setPoint(orderPic: LocationPoint): void;
  setAllItems(allItems: CartCatalogItem[]): void;
  getNewPriceItems(city: string): Promise<void>;
  setFreeItems(freeItems: UtensilRule[]): void;
  setActiveCartMap(active: boolean): void;
  setActiveDataTimePicker(active: boolean): void;
  loadPointList(): Promise<boolean>;
  setActiveMenuCart(active: boolean, nameList?: string | null): Promise<void>;
  setActiveModalBasket(active: boolean): Promise<void>;
  getDataPred(): Promise<void | 'error'>;
  getTimesPred(
    point_id?: Id | null,
    date?: string | null,
    typeOrder?: string | number | null,
    cart?: unknown
  ): Promise<void | 'error'>;
  getMySavedAddr(city_id: Id, address?: Address): Promise<void>;
  restorePendingSbpOrder(city?: string): PendingSbp | null;
  startSbpRedirect(confirmationUrl?: string): 'pending' | 'error';
  showCardPayment(
    confirmationToken: string | undefined,
    paymentEventBase: PaymentContext,
    funcClose?: () => void
  ): Promise<void>;
  createOrder(
    token: string,
    city_id: string,
    funcClose?: () => void,
    options?: OrderOptions
  ): Promise<CreationResult>;
  trueOrderCash(token: string, point_id: Id, order_id: Id): Promise<boolean>;
  clearCartData(expected?: CheckoutCart | null): void;
  getItems(): void;
  setDataPromoBasket(): void;
  setNeedDops(needDops: Extras): void;
  check_need_dops(): void;
  check_max_count(item_id: Id): number;
  plus(item_id: Id, cat_id?: Id): void;
  addRecommendationToCart(
    recommendation?: Product,
    context?: RecommendationAction
  ): void;
  trackRecommendationAction(context?: RecommendationAction): Promise<unknown>;
  minus(item_id: Id, type?: string | number): void;
  setFreeDrive(freeDrive: number): void;
  resolvePreorderBase(dateTimeOrder?: OrderTime | null): dayjs.Dayjs;
  promoCheck(): PromoResult;
  getMapCart(this_module: 'contacts' | 'cart', city: string): Promise<boolean>;
  changePointClick(addr: string, opts?: { touch?: boolean }): void;
  repeatOrder(order: OrderDetails, mobile?: boolean): void;
}

export interface CartContext<Ports = never> {
  stores: Ports;
  set: StoreApi<CartState>['setState'];
  get: StoreApi<CartState>['getState'];
}

export function createCartModel(stores: CartPorts): StateCreator<CartState> {
  return (set, get) => ({
    items: [],
    //itemsOnDops: [],
    itemsOffDops: [],
    itemsWithPromo: [],

    allItems: [],
    freeItems: [],
    cityExtras: [],
    needDops: [],
    dopListCart: [],
    itemsCount: 0,
    allPrice: 0,
    allPriceWithoutPromo: null,

    promoRequest: null,
    promoInfo: null,
    checkPromo: null,
    free_drive: 0,

    checkNewOrder: null,

    zones: [],
    center_map: null,
    cartMapRevision: 0,
    cartMapLoadState: 'idle',

    //0 - доставка / 1 - самовывоз
    typeOrder: 'dev',

    //0 - обычный / 1 - пред
    // byTime: 0,

    // даты для заказа
    datePreOrder: null,

    // время для заказа
    timePreOrder: null,

    //адрес доставки
    orderAddr: null,

    //точка самовывоза
    orderPic: 0,

    // найти добавляемый промо товар в корзине(items)
    //promoItemsFind: false,

    // открыть модалку оформления заказа на ПК
    openModalBasket: false,

    // открыть модалки в оформлении заказа на Мобилке
    openMenuCart: false,

    // название списка при оформлении заказа
    nameList: null,

    // открытие модалки чтобы выбрать время и дату заказа
    openDataTimePicker: false,

    // открыть модалку чтобы выбрать точку для оформления заказа в мобилке
    openMapPoints: false,

    // список точек для оформления заказа
    pointList: [],
    pointListCity: '',
    pointListLoadState: 'idle',
    pointListRequestId: 0,

    // список адресов досткаи для оформления заказа
    addrList: [],
    addressRequest: null,

    // id точки для оформления заказа
    point_id: null,

    // выбранное время и дата заказа
    dateTimeOrder: null,

    // тип способа оплаты
    typePay: null,

    // комментарий курьеру
    comment: '',

    // сумма доставки заказа
    summDiv: 0,

    // сдача при оплате наличными курьеру
    sdacha: '',

    openPayForm: false,
    quoteReview: null,

    openConfirmForm: false,
    dopListConfirm: [],

    DBClick: false,

    // проверка наличия в корзине роллов, пиццы или всего
    cart_is: 'all',

    promoName: '',

    pendingSbpOrder: null,
    sbpPaymentState: 'idle',
    sbpPaymentUrl: null,

    ya_metrik: {
      togliatti: 47085879,
      samara: 47085879,
    },

    global_checkout: null,
    cardPaymentState: 'idle',
    cardPaymentRevision: 0,
    cardRenderTimer: null,
    retryCardPayment: null,
    // Причина, по которой встроенная форма не открылась; пока она есть,
    // заказ можно оплатить на странице ЮKassa.
    cardHostedFallback: null,
    // Счётчик показов встроенной формы одного заказа — для статистики повторов.
    cardFormAttempt: null,
    cardPreflightState: 'idle',
    cardScriptFailures: 0,
    orderAttemptRetry: null,
    cardPreflightRetry: null,
    cardPreflightHosted: null,
    cardHostedUrl: null,
    cardPreflightMessage: '',
    cardEmbeddedContext: null,
    cardHostedContext: null,
    // Защита относится к открытой попытке, а не ко всем заказам аккаунта.
    cardCheckoutAttemptActive: false,
    orderCreationInFlight: null,

    openMailForm: false,
    continueCheckoutAfterEmail: false,

    openDopsForm: false,

    // timestamp последнего обновления корзины
    cartUpdatedAt: 0,
    cartRevision: '',
    cartStorageFailed: false,
    checkoutCart: null,
    pendingCatalogItems: null,
    pendingCatalogCheckoutReset: false,

    ...createCartPayments({ set, get, stores }),
    ...createCartCheckout({ set, get, stores }),
    ...createCartPromotions({ set, get, stores }),
    ...createCartDelivery({ set, get, stores }),
    ...createCartStorage({ set, get, stores }),
    ...createCartCatalog({ set, get, stores }),
    ...createCartReorder({ set, get, stores }),
    ...createCartItems({ set, get, stores }),
    ...createCartRecommendations({ set, get, stores }),
    ...createCartForm({ set, get }),
  });
}
