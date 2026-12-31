import type {
  Id,
  Product,
  Category,
  Banner,
  OrderRef,
  OrderDetails,
} from '@/site/shared/api/models';
import type ymaps from 'yandex-maps';
import type { StoreApi } from 'zustand';

import type { HeaderState } from './header';
import type { CartState } from './cart';
import type { ContactsState } from './contacts';
import type { PromotionsState } from './promotions';
import type { ProfileState } from './profile';
import type { FooterState } from './footer';
import type { CitiesState } from './cities';
import type { CatalogState } from './catalog';

export interface Stores {
  readonly header: StoreApi<HeaderState>;
  readonly cart: StoreApi<CartState>;
  readonly contacts: StoreApi<ContactsState>;
  readonly promotions: StoreApi<PromotionsState>;
  readonly profile: StoreApi<ProfileState>;
  readonly footer: StoreApi<FooterState>;
  readonly cities: StoreApi<CitiesState>;
  readonly catalog: StoreApi<CatalogState>;
}

export type * from '@/site/shared/api/models';

export type TextChange = { target: { value: string } };
export type ModalClick = { target: Element };
export type PendingRequest<T> = { key: string; promise: Promise<T> };
export type AuthRequest = import('@/site/shared/api/requests').ActionRequest<
  'sendsmsrp' | 'create_profile'
>;
export type ProfileColor = { id: number; login: string; item: string };
export interface CatalogSnapshot {
  category: Category[];
  items: Category[];
}
export type Carousel = { autoplay?: { start?(): void; stop?(): void } };
export type ProductSnapshot = {
  foodValue?: boolean;
  openItem: Product;
  typeModal?: string;
  typeModal_dop?: string;
};
export type ProductOptions = {
  forgetCurrentItem?: boolean;
  stackCurrentItem?: boolean;
  withoutRecommendations?: boolean;
  push?: boolean;
  stack?: boolean;
};
export type PromotionDetails = {
  banner: Banner;
  typePromo: number;
  openBannerItems: Product[];
};
export type PromoResult = { st: boolean; text: string };
export interface RecommendationAction {
  city?: Id;
  itemId?: Id;
  recUuid?: string;
  surface?: string;
  action?: string;
  position?: number;
  cartExperiment?: Record<string, unknown> | null;
}
export type MapCenter = {
  center: number[];
  zoom: number;
  controls: string[];
  behaviors?: string[];
  duration?: number;
};
export type MapInstance = ymaps.Map;
export type PaymentMethod = { id: string; name: string };
export interface PaymentAttempt extends OrderRef {
  key: string;
  count: number;
}
export interface PaymentContext extends OrderRef {
  orderId?: number;
  pointId?: number;
  city?: string;
  owner?: string;
  url?: string;
  check?: OrderDetails;
  confirmationToken?: string;
  eventBase?: PaymentContext;
  payment_flow_id?: string;
  payment_action?: string;
  payment_method?: string;
  payment_confirmation?: string;
}
export interface PaymentResult {
  st?: boolean;
  status?: string;
}
export type PendingSbp = {
  method?: 'sbp';
  pointId: number;
  orderId: number;
  city: string;
};
export type CheckoutWidget = { destroy?: () => void };
export type OrderOptions = {
  confirmation?: string;
  formFailure?: string;
  formAttempt?: PaymentAttempt;
};
export type CreationResult = 'nothing' | 'wait_payment' | 'to_cart' | void;
