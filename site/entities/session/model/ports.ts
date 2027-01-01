import type { HeaderState } from './header';
import type { CitiesState } from './cities';
import type { CartState } from './cart';
import type { ProfileState } from './profile';
import type { CatalogState } from './catalog';

// Зависимость сообщает, какие данные и команды доступны сценарию.
// Право на произвольную запись в чужое хранилище не передаётся.
interface Reader<State, Keys extends keyof State> {
  getState(): Readonly<Pick<State, Keys>>;
}

export interface AlertPort {
  header: Reader<HeaderState, 'setActiveModalAlert'>;
}

export interface HeaderPorts {
  cities: Reader<CitiesState, 'thisCity'>;
  cart: Reader<CartState, 'restoreOwnedCheckout'>;
  profile: Reader<ProfileState, 'saveUserActions' | 'setUser'>;
  expireAccount(token: string): void;
}

export interface AccountPorts {
  cities: Reader<CitiesState, 'thisCity'>;
  header: Reader<HeaderState, 'token' | 'token_tmp' | 'setActiveModalAlert'>;
}

export interface ProfilePorts extends AccountPorts {
  cities: Reader<CitiesState, 'thisCity' | 'thisCityList'>;
  header: Reader<
    HeaderState,
    | 'token'
    | 'token_tmp'
    | 'setActiveModalAlert'
    | 'showLoad'
    | 'setActiveModalSelectAddress'
  >;
  cart: Reader<
    CartState,
    | 'setAddrDiv'
    | 'setSummDiv'
    | 'setActiveMenuCart'
    | 'getMySavedAddr'
    | 'removeDeliveryAddress'
  >;
}

export interface RecommendationPorts {
  cities: Reader<CitiesState, 'thisCity' | 'thisCityList'>;
  cart: Reader<
    CartState,
    'typeOrder' | 'orderPic' | 'orderAddr' | 'allItems' | 'items'
  >;
  header: Reader<HeaderState, 'token'>;
  catalog: Reader<CatalogState, 'CatsItems'>;
}

export interface CatalogPorts extends RecommendationPorts {
  profile: Reader<ProfileState, 'saveUserActions'>;
}

export interface CartCatalogPorts extends AlertPort {
  cities: Reader<CitiesState, 'thisCity'>;
}

export interface CartItemPorts extends AlertPort {
  profile: Reader<ProfileState, 'saveUserActions'>;
}

export interface DeliveryPorts extends AlertPort {
  cities: Reader<CitiesState, 'thisCity'>;
  header: Reader<HeaderState, 'token' | 'setActiveModalAlert'>;
}

export interface CartPromoPorts extends DeliveryPorts {
  profile: Reader<ProfileState, 'saveUserActions'>;
}

export interface CartStoragePorts {
  cities: Reader<CitiesState, 'thisCity' | 'thisCityList'>;
  header: Reader<HeaderState, 'token'>;
  profile: Reader<ProfileState, 'userInfo'>;
}

export interface ReorderPorts extends CartPromoPorts {
  header: Reader<
    HeaderState,
    'token' | 'setActiveModalAlert' | 'setActiveBasket'
  >;
  profile: Reader<ProfileState, 'saveUserActions' | 'closeOrder'>;
}

export interface PaymentPorts extends DeliveryPorts {
  profile: Reader<
    ProfileState,
    'saveUserActions' | 'getOrderList' | 'getCountPromos_Orders'
  >;
}

export interface CheckoutPorts extends PaymentPorts {
  header: Reader<
    HeaderState,
    | 'token'
    | 'setActiveModalAlert'
    | 'setActiveModalAuth'
    | 'showLoad'
    | 'isShowLoad'
    | 'YToken'
  >;
  profile: Reader<
    ProfileState,
    | 'saveUserActions'
    | 'getOrderList'
    | 'getCountPromos_Orders'
    | 'userInfo'
    | 'sessionRevision'
  >;
}

export interface CartPorts
  extends RecommendationPorts, CheckoutPorts, ReorderPorts {
  cities: Reader<CitiesState, 'thisCity' | 'thisCityList'>;
  header: Reader<
    HeaderState,
    | 'token'
    | 'setActiveModalAlert'
    | 'setActiveModalAuth'
    | 'setActiveBasket'
    | 'showLoad'
    | 'isShowLoad'
    | 'YToken'
  >;
  profile: Reader<
    ProfileState,
    | 'saveUserActions'
    | 'getOrderList'
    | 'getCountPromos_Orders'
    | 'userInfo'
    | 'sessionRevision'
    | 'closeOrder'
  >;
}
