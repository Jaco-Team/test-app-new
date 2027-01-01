import type { StateCreator, StoreApi } from 'zustand';
import type { createOrderHistoryActions } from '@/site/shared/lib/orderHistory';
import type { OrderDetailsState } from './orderDetails';
import type { ProfilePorts } from './ports';
import { createProfileOrders } from './profileOrders';
import { createProfileAccount } from './profileAccount';
import { createProfileAddresses } from './profileAddresses';
import { createProfileAddressMap } from './profileAddressMap';
import { createProfileActivity } from './profileActivity';
import type {
  Id,
  City,
  PendingRequest,
  UserProfile,
  SecurityNotice,
  ProfileColor,
  ProfilePromotion,
  OrderRef,
  OrderRecord,
  OrderDetails,
  Address,
  StreetSuggestion,
  DeliveryZone,
  MapCenter,
  MapInstance,
} from './contracts';

export interface ProfileState
  extends ReturnType<typeof createOrderHistoryActions>, OrderDetailsState {
  sessionRevision: number;
  resetProfileSession(): void;
  promoListActive: ProfilePromotion[];
  promoListOld: ProfilePromotion[];
  orderList: OrderRecord[];
  userInfo: UserProfile;
  profileNeedsRefresh: boolean;
  modalOrder: OrderDetails;
  openModal: boolean;
  openModalDelete: boolean;
  isOpenModalAddr: boolean;
  shortName: string;
  streets: Address[];
  allStreets: Address[];
  city: string;
  thisMAP: MapInstance | null;
  is_fetch: boolean;
  chooseAddrStreet: Address;
  chooseAddrStreet_xy?: number[] | null;
  infoAboutAddr: Address | null;
  cityList: City[];
  is_fetch_save_new_addr: boolean;
  active_city: Id;
  center_map: MapCenter | null;
  zones: DeliveryZone[];
  openModalAccount: boolean;
  colorAccount: ProfileColor;
  openModalProfile: boolean;
  modalName: string | null;
  openModalAddress: boolean;
  streetId: Id;
  year: string | number;
  yearList: { name: Id }[];
  openModalYear: boolean;
  openModalGetAddress: boolean;
  street_list: StreetSuggestion[];
  choose_street: string;
  addressInput: string;
  addressEntrance: string;
  addressRevision: number;
  addressSuggestionRevision: number;
  addressInitRevision: number;
  addressLoadState: 'idle' | 'loading' | 'ready' | 'error';
  addressLoadCity: string;
  addressVerifiedKey: string | null;
  addressPending: PendingRequest<boolean> | null;
  addressCandidates: { revision: number; addrs: Address[] } | null;
  count_promo: number;
  count_orders: number;
  countsPending: {
    key: symbol;
    city: string;
    token: string;
    promise: Promise<void>;
  } | null;
  street_id: number;
  dataOrder: OrderRef | null;
  securityNotice: SecurityNotice | null;
  securityNoticeUserId: Id | null;
  setAddressInput(value: string): void;
  setAddressEntrance(value: string | number): void;
  getAddrList(value: string): Promise<void>;
  chooseStreet(addr: StreetSuggestion | string, pd?: string): Promise<boolean>;
  verifyAddressInput(): Promise<boolean>;
  setActiveGetAddressModal(active: boolean): void;
  setYear(year?: number | string): void;
  setActiveModalYear(active: boolean, list: OrderRecord[]): void;
  setActiveAddressModal(active: boolean, id?: Id, city?: string): Promise<void>;
  getMapMobile(id?: Id, city?: string): Promise<boolean>;
  setActiveProfileModal(active: boolean, modalName?: string): void;
  setActiveAccountModal(active: boolean, modalName?: string): void;
  clearSecurityNotice(): void;
  markSecurityNoticeRead(noticeId: Id, userId: Id): void;
  setAccountColor(colorAccount: ProfileColor): void;
  getPromoList(
    this_module: 'promokody',
    city: string,
    userToken?: string
  ): Promise<void>;
  getUserInfo(
    this_module: 'profile',
    city: string,
    userID?: string,
    force?: boolean
  ): Promise<void>;
  getCountPromos_Orders(
    city?: string,
    options?: { force?: boolean }
  ): Promise<void>;
  setUser(user: UserProfile): void;
  updateUser(
    this_module: 'profile',
    city: string,
    userToken: string,
    changes?: Partial<UserProfile>
  ): Promise<boolean>;
  getOrderRefresh(
    this_module: 'zakazy',
    city: string,
    userToken: string,
    order_id?: Id,
    point_id?: Id
  ): Promise<void>;
  closeOrder(): void;
  openModalDel(order_id?: Id, point_id?: Id): void;
  closeModalDel(): void;
  closeModalAddr(): void;
  openModalAddr(id?: Id, city?: string): Promise<boolean>;
  orderDel(
    this_module: 'zakazy',
    userToken: string,
    text: string
  ): Promise<void>;
  setAddress(address?: Address): boolean;
  checkStreet(
    street: string,
    home: string,
    pd: string,
    city_id: Id
  ): Promise<boolean>;
  setClearAddr(): void;
  saveNewAddr(
    pd: string,
    domophome: boolean,
    et: string,
    kv: string,
    comment: string,
    token: string,
    is_main: boolean,
    nameAddr?: string,
    city_id?: Id
  ): Promise<void>;
  updateAddr(
    pd: string,
    domophome: boolean,
    et: string,
    kv: string,
    comment: string,
    token: string,
    is_main: boolean,
    nameAddr?: string,
    city_id?: Id
  ): Promise<void>;
  delAddr(addr_id: Id, token: string): Promise<void>;
  updateStreetList(city_id: Id): Promise<void>;
  clearAddr(): void;
  setMapZone(zones: DeliveryZone[], city_center: number[]): void;
  setAddrPoint(point: number[]): void;
  delAddrPoint(): void;
  saveUserActions(
    event: string,
    param?: Id,
    price?: string | number,
    item_id?: Id
  ): Promise<void>;
}

export interface ProfileActionContext<Ports = ProfilePorts> {
  stores: Ports;
  get: StoreApi<ProfileState>['getState'];
  set: StoreApi<ProfileState>['setState'];
  isCurrentSession(token?: string, city?: string): boolean;
}

function profileDefaults() {
  return {
    sessionRevision: 0,
    promoListActive: [],
    promoListOld: [],
    userInfo: {},
    profileNeedsRefresh: false,
    modalOrder: {},
    orderDetailsError: null,
    openModal: false,
    openModalDelete: false,
    isOpenModalAddr: false,
    shortName: '',
    streets: [],
    allStreets: [],
    city: '',
    thisMAP: null,
    is_fetch: false,
    chooseAddrStreet: {},
    chooseAddrStreet_xy: null,
    infoAboutAddr: null,
    cityList: [],
    is_fetch_save_new_addr: false,
    active_city: 0,

    center_map: null,
    zones: [],

    openModalAccount: false,
    // colorAccount: {id: 6, login: "rgba(111, 190, 248, 1)", item: 'rgba(111, 190, 248, 0.1)'},
    colorAccount: {
      id: 6,
      login: '#F86F6F',
      item: 'rgba(248, 11, 11, 0.1)',
    },

    openModalProfile: false,
    modalName: null,

    openModalAddress: false,
    streetId: 0,

    year: '',
    yearList: [],
    openModalYear: false,

    openModalGetAddress: false,
    street_list: [],
    choose_street: '',
    addressInput: '',
    addressEntrance: '',
    addressRevision: 0,
    addressSuggestionRevision: 0,
    addressInitRevision: 0,
    addressLoadState: 'idle' as const,
    addressLoadCity: '',
    addressVerifiedKey: null,
    addressPending: null,
    addressCandidates: null,

    count_promo: 0,
    count_orders: 0,
    countsPending: null,

    street_id: 0,

    dataOrder: null,
    securityNotice: null,
    securityNoticeUserId: null,
  };
}

export function createProfileModel(
  stores: ProfilePorts
): StateCreator<ProfileState> {
  const isCurrentSession = (token?: string, city?: string) => {
    const currentCity = stores.cities.getState().thisCity;
    return (
      !!token &&
      stores.header.getState().token === token &&
      (!city || !currentCity || currentCity === city)
    );
  };

  return (set, get) => {
    const context = { set, get, stores, isCurrentSession };
    const account = createProfileAccount(context);
    const orders = createProfileOrders(context);
    return {
      ...profileDefaults(),
      ...account.actions,
      ...orders.actions,
      ...createProfileAddresses(context),
      ...createProfileAddressMap(context),
      ...createProfileActivity(stores),
      resetProfileSession() {
        // При повторном входе в тот же аккаунт ни токен, ни город не отличают старые ответы.
        const previous = get();
        account.invalidate();
        orders.invalidate();
        set({
          ...profileDefaults(),
          sessionRevision: previous.sessionRevision + 1,
          addressRevision: previous.addressRevision + 1,
          addressSuggestionRevision: previous.addressSuggestionRevision + 1,
          addressInitRevision: previous.addressInitRevision + 1,
        });
        if (previous.addressCandidates)
          stores.header.getState().setActiveModalSelectAddress(false, []);
        if (previous.is_fetch) stores.header.getState().showLoad(false);
      },
    };
  };
}
