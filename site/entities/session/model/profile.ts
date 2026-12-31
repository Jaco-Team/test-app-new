import { readInteger } from './numbers';
import { api, apiAddress } from '@/site/shared/api/client';
import {
  buildStreetAddress,
  getDeliveryCoordinates,
  getAddressLabel,
  parseAddressInput,
  addressVerificationKey,
  sameAddressHouse,
} from '@/site/shared/lib/streetAddress';
import createMetrikaTracker from '@/site/shared/analytics/createMetrikaTracker';
import { reachGoal, setUserIdAll } from '@/site/shared/analytics/metrika';
import { createOrderHistoryActions } from '@/site/shared/lib/orderHistory';
import type { StateCreator } from 'zustand';
import {
  captureMapStateIssue,
  getStreetMapCenterFromJson,
  withYMapsReady,
} from './maps';
import { showCheckoutApiError, syncSentryUser } from './status';
import type {
  Stores,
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

export interface ProfileState extends ReturnType<
  typeof createOrderHistoryActions
> {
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
  getOrder(
    this_module: 'zakazy',
    city: string,
    userToken: string,
    order_id: Id,
    point_id: Id
  ): Promise<void>;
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

function shouldReportMissingStreetMapCenter(streetId?: Id) {
  return Number(streetId) > 0;
}

// helper: при отмене заказа order_id/point_id может не сохранится в сторе, возможно на старых телефонах из-за потери состояния, точно не понятно
const resolveOrderIds = (get: () => ProfileState) => {
  const st = get();
  return {
    order_id:
      st?.dataOrder?.order_id ?? st?.modalOrder?.order?.order_id ?? null,
    point_id:
      st?.dataOrder?.point_id ?? st?.modalOrder?.order?.point_id ?? null,
  };
};

function profileDefaults() {
  return {
    sessionRevision: 0,
    promoListActive: [],
    promoListOld: [],
    userInfo: {},
    profileNeedsRefresh: false,
    modalOrder: {},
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

export function createProfileModel(stores: Stores): StateCreator<ProfileState> {
  let profileUpdate: { revision: number; result: Promise<boolean> } | undefined;
  let profileRequest:
    { token: string; city: string; promise: Promise<void> } | undefined;
  let promoRevision = 0;
  let orderRevision = 0;
  const isCurrentSession = (token?: string, city?: string) => {
    const currentCity = stores.cities.getState().thisCity;
    return (
      !!token &&
      stores.header.getState().token === token &&
      (!city || !currentCity || currentCity === city)
    );
  };

  function applySavedAddress(
    draft: ProfileState,
    token: string,
    cityId: Id,
    kv: string,
    id?: Id,
    created?: Address
  ) {
    const current = stores.profile.getState();
    const siteCity =
      stores.cities.getState().thisCity || draft.city || draft.addressLoadCity;
    const sameForm = current.addressInitRevision === draft.addressInitRevision;
    if (sameForm) current.closeModalAddr();
    current.getUserInfo('profile', siteCity, token, true);

    // Адрес из другого города редактируется в кабинете без смены города заказа.
    if (draft.addressLoadCity && draft.addressLoadCity !== siteCity) return;
    const cart = stores.cart.getState();
    if (sameForm && created) {
      cart.setAddrDiv(created);
      cart.setSummDiv(created.sum_div ?? 0);
      cart.setActiveMenuCart(false, null);
    }
    const { street, home } = draft.chooseAddrStreet;
    cart.getMySavedAddr(
      cityId,
      sameForm ? { street, home, kv, id } : undefined
    );
  }

  return (set, get) => ({
    ...profileDefaults(),
    resetProfileSession: () => {
      // Сравнения токена и города недостаточно при повторном входе в тот же аккаунт.
      profileRequest = undefined;
      promoRevision++;
      orderRevision++;
      const previous = get();
      get().clearOrderList();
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

    // Изменение видимого текста немедленно отменяет подтверждение старого адреса.
    setAddressInput: (value) => {
      const addressInput = String(value ?? '');
      if (addressInput === get().addressInput) return;
      set({
        addressInput,
        choose_street: addressInput,
        chooseAddrStreet: {},
        street_id: 0,
        street_list: [],
        addressRevision: get().addressRevision + 1,
        addressSuggestionRevision: get().addressSuggestionRevision + 1,
        addressVerifiedKey: null,
        addressPending: null,
        addressCandidates: null,
        is_fetch: false,
      });
      stores.header.getState().setActiveModalSelectAddress(false, []);
      stores.header.getState().showLoad(false);
    },

    setAddressEntrance: (value) => {
      const entrance = String(value ?? '');
      if (entrance === get().addressEntrance) return;
      set({
        addressEntrance: entrance,
        chooseAddrStreet: {},
        street_id: 0,
        addressRevision: get().addressRevision + 1,
        addressVerifiedKey: null,
        addressPending: null,
        addressCandidates: null,
        is_fetch: false,
      });
      stores.header.getState().setActiveModalSelectAddress(false, []);
      stores.header.getState().showLoad(false);
    },

    getAddrList: async (value) => {
      const revision = get().addressSuggestionRevision + 1;
      const cityId = get().active_city;
      const addressRevision = get().addressRevision;
      set({ addressSuggestionRevision: revision });
      const current = () =>
        get().addressSuggestionRevision === revision &&
        get().addressRevision === addressRevision &&
        get().active_city === cityId;
      if (!String(value ?? '').trim()) {
        set({ street_list: [] });
        return;
      }
      const city = [
        ...(get().cityList ?? []),
        ...(stores.cities.getState().thisCityList ?? []),
      ].find(({ id }) => Number(id) === Number(cityId))?.name;
      if (!city) return;
      try {
        const res = await apiAddress(city, value);
        if (!current()) return;
        set({
          street_list: ((res && res.results) ?? []).map((str) => ({
            name: str?.title?.text ?? '',
            title: str?.subtitle?.text,
            full: str,
          })),
        });
      } catch {
        if (current()) set({ street_list: [] });
      }
    },

    chooseStreet: (addr, pd = get().addressEntrance) => {
      if (typeof addr === 'string' || !addr?.full) {
        get().setAddressInput(
          typeof addr === 'string' ? addr : (addr?.name ?? '')
        );
        return get().verifyAddressInput();
      }
      const cityName = [
        ...(get().cityList ?? []),
        ...(stores.cities.getState().thisCityList ?? []),
      ].find(({ id }) => Number(id) === Number(get().active_city))?.name;
      const address = buildStreetAddress(
        addr.full.address?.component ?? [],
        cityName
      );
      get().setAddressInput(getAddressLabel(address));
      get().setAddressEntrance(pd);
      set({ street_list: [] });
      return get().checkStreet(
        address.street,
        address.home,
        get().addressEntrance,
        get().active_city
      );
    },

    verifyAddressInput: () => {
      const state = get();
      const key = addressVerificationKey(
        state.addressInput,
        state.addressEntrance,
        state.active_city
      );
      if (state.addressVerifiedKey === key && state.street_id > 0)
        return Promise.resolve(true);
      if (state.addressPending?.key === key)
        return state.addressPending.promise;
      const address = parseAddressInput(state.addressInput);
      if (!address || !Number(state.active_city)) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Укажите улицу и номер дома, например: улица Маршала Жукова, 58',
            false
          );
        return Promise.resolve(false);
      }
      return get().checkStreet(
        address.street,
        address.home,
        state.addressEntrance,
        state.active_city
      );
    },

    // открытие/закрытие модалки для выбора Адреса доставки
    setActiveGetAddressModal: (active) => {
      set({ openModalGetAddress: active });
    },

    // установить год в Истории заказов в мобильной версии
    setYear: (year) => {
      set({ year });
    },

    // открытие/закрытие модалки выбора года в Истории заказов в мобильной версии
    setActiveModalYear: (active, list) => {
      const yearList = list.flatMap((item) =>
        item.year == null ? [] : [{ name: item.year }]
      );
      set({
        openModalYear: active,
        yearList,
        ...(list.length && { orderList: list }),
      });
    },

    // открытие/закрытие модалки с указанием адреса в Адресах доставки и при Оформлении заказа
    setActiveAddressModal: async (active, id, city = '') => {
      if (active) {
        set({ openModalAddress: true, streetId: id });
        await get().getMapMobile(id, city);
      } else {
        get().clearAddr();
        set({
          openModalAddress: false,
          streetId: 0,
          chooseAddrStreet_xy: null,
        });
      }
    },

    // карта для модалки выбора адреса доставки в мобильной версии
    getMapMobile: async (id, city = '') => {
      get().clearAddr();
      const initRevision = get().addressInitRevision + 1;
      const requestedCity = city || get().city;
      set({
        addressInitRevision: initRevision,
        active_city: 0,
        addressLoadState: 'loading',
        addressLoadCity: requestedCity,
        zones: [],
        center_map: null,
        allStreets: [],
        cityList: [],
      });
      const initialDraftRevision = get().addressRevision;
      let json;
      try {
        json = await api('profile', {
          type: 'get_data_for_streets' as const,
          city_id: requestedCity,
          street_id: id,
        });
      } catch {
        json = null;
      }
      if (get().addressInitRevision !== initRevision) return false;
      if (
        json?.st === false ||
        !Array.isArray(json?.zones) ||
        !Number(json?.city)
      ) {
        set({ addressLoadState: 'error' });
        showCheckoutApiError(
          stores,
          json,
          'Не удалось загрузить адреса. Проверьте интернет и попробуйте ещё раз.'
        );
        return false;
      }
      const untouched = get().addressRevision === initialDraftRevision;
      const mapCenter = getStreetMapCenterFromJson(json);
      if (!mapCenter && shouldReportMissingStreetMapCenter(id)) {
        captureMapStateIssue(
          'Street map response does not contain map center',
          {
            source: 'useProfileStore.getMapMobile',
            city: requestedCity,
            streetId: id,
            hasThisInfoXy: Boolean(json?.this_info?.xy),
            hasCityCenter: json?.city_center != null,
          }
        );
      }
      set({
        addressLoadState: 'ready',
        allStreets: Array.isArray(json.streets) ? json.streets : [],
        infoAboutAddr: json.this_info ?? null,
        cityList: Array.isArray(json.cities) ? json.cities : [],
        active_city: Number(json.city),
        chooseAddrStreet: untouched ? (json.this_info ?? {}) : {},
        choose_street: untouched ? '' : get().choose_street,
        addressInput: untouched
          ? getAddressLabel(json.this_info ?? {})
          : get().addressInput,
        addressEntrance: untouched
          ? String(json.this_info?.pd ?? '')
          : get().addressEntrance,
        street_id: untouched ? Number(json.this_info?.street_id ?? 0) : 0,
        addressVerifiedKey: null,
        center_map: mapCenter
          ? { center: mapCenter, zoom: 11.5, controls: [] }
          : null,
        zones: json.zones,
      });
      return true;
    },

    // открытие/закрытие модалки в Профиле в мобильной версии
    setActiveProfileModal: (active, modalName) => {
      set({ openModalProfile: active, modalName });
    },

    // открытие/закрытие модалки в Аккаунте для выбора цвета или выхода из Аккаунта в мобильной версии
    setActiveAccountModal: (active, modalName) => {
      set({ openModalAccount: active, modalName });
    },

    clearSecurityNotice: () => {
      set({
        securityNotice: null,
        securityNoticeUserId: null,
      });
    },

    markSecurityNoticeRead: (noticeId, userId) => {
      const currentNotice = get().securityNotice;
      const currentNoticeId = String(currentNotice?.id || '');
      const currentUserId = String(get().securityNoticeUserId || '');

      if (
        currentNoticeId !== String(noticeId || '') ||
        currentUserId !== String(userId || '')
      ) {
        return;
      }

      set({
        securityNotice: {
          ...currentNotice,
          pending: false,
        },
      });
    },

    // изменение цвета в Аккаунте
    setAccountColor: (colorAccount) => {
      set({ colorAccount });
    },

    getPromoList: async (this_module, city, userToken) => {
      if (!isCurrentSession(userToken, city)) return;
      const revision = ++promoRevision;
      const data = {
        type: 'get_my_promos' as const,
        city_id: city,
        user_id: userToken,
      };

      const json = await api(this_module, data);

      if (
        revision !== promoRevision ||
        !isCurrentSession(userToken, city) ||
        json?.st === false
      )
        return;
      set({
        promoListActive: Array.isArray(json?.active_list)
          ? json.active_list
          : [],
        promoListOld: Array.isArray(json?.old_list) ? json.old_list : [],
        city,
      });
    },
    ...createOrderHistoryActions({
      set,
      get,
      request: api,
      getToken: () => stores.header.getState().token,
      getCity: () => stores.cities.getState().thisCity,
    }),
    getUserInfo: (this_module, city, userID, force = false) => {
      if (!userID || !isCurrentSession(userID, city)) return Promise.resolve();
      if (
        !force &&
        profileRequest?.token === userID &&
        profileRequest.city === city
      )
        return profileRequest.promise;

      const session = get().sessionRevision;
      const promise = Promise.resolve(
        api(this_module, {
          type: 'get_my_info',
          city_id: city,
          user_id: userID,
        })
      )
        .then((json) => {
          if (
            profileRequest?.promise !== promise ||
            !isCurrentSession(userID, city) ||
            json?.st === false ||
            json?.transport_error ||
            !json?.user
          )
            return;
          const uid = json.user.id;
          set({
            shortName: json.user.name?.substring(0, 1).toUpperCase() ?? '',
            userInfo: json.user,
            profileNeedsRefresh: false,
            streets: json.streets ?? [],
            city,
            securityNotice: json.security_notice ?? null,
            securityNoticeUserId: uid ?? null,
          });

          const stillCurrent = () =>
            get().sessionRevision === session &&
            isCurrentSession(userID, city) &&
            get().userInfo.id === uid;
          if (!stillCurrent()) return;
          syncSentryUser(json.user, city);
          if (uid && typeof window !== 'undefined') {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ event: 'userId', user_id: String(uid) });
            setUserIdAll(uid, stillCurrent);
          }
        })
        .finally(() => {
          if (profileRequest?.promise === promise) profileRequest = undefined;
        });
      profileRequest = { token: userID, city, promise };
      return promise;
    },

    getCountPromos_Orders: (city, { force = false } = {}) => {
      const token = stores.header.getState().token;
      if (
        !token ||
        (!force &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden')
      )
        return Promise.resolve();
      city ??= stores.cities.getState().thisCity ?? undefined;
      if (!city || !isCurrentSession(token, city)) return Promise.resolve();
      const pending = get().countsPending;
      if (!force && pending?.token === token && pending?.city === city)
        return pending.promise;
      const key = Symbol();
      const promise = (async () => {
        try {
          const json = await api('zakazy', {
            type: 'get_my_count_orders_promos' as const,
            city_id: city,
            user_id: token,
          });
          if (
            stores.header.getState().token !== token ||
            get().countsPending?.key !== key ||
            stores.cities.getState().thisCity !== city ||
            json?.st === false
          )
            return;
          const promo = readInteger(json?.count_promo, 10);
          const orders = readInteger(json?.count_orders, 10);
          if (Number.isFinite(promo) && Number.isFinite(orders))
            set({ count_promo: promo, count_orders: orders });
        } catch {
          // Сбой фонового счётчика не должен прерывать работу страницы.
        } finally {
          if (get().countsPending?.key === key) set({ countsPending: null });
        }
      })();
      set({ countsPending: { key, token, city, promise } });
      return promise;
    },

    setUser: (user) => {
      syncSentryUser(user, get().city);

      set({
        // shortName: user?.name?.substring(0, 1) + user?.fam?.substring(0, 1),
        shortName: user?.name?.substring(0, 1),
        userInfo: user,
        securityNotice: null,
        securityNoticeUserId: null,
      });
    },

    // API принимает профиль целиком. Следующее изменение отправляем уже
    // поверх подтверждённых данных, чтобы не затереть соседнее поле.
    updateUser: (this_module, city, userToken, changes = {}) => {
      const revision = get().sessionRevision;
      const current = () =>
        get().sessionRevision === revision && isCurrentSession(userToken, city);
      const previous =
        profileUpdate?.revision === revision ? profileUpdate.result : undefined;
      const result = (async () => {
        if (previous) await previous;
        if (!current()) return false;
        const needsRefresh = () =>
          get().profileNeedsRefresh ||
          !get().userInfo.id ||
          get().userInfo.spam === undefined;
        if (needsRefresh()) {
          await get().getUserInfo(this_module, city, userToken);
          if (!current() || needsRefresh()) return false;
        }
        const user = { ...get().userInfo, ...changes };
        const response = await api(this_module, {
          type: 'update_user',
          city_id: city,
          user_id: userToken,
          user: JSON.stringify(user),
        }).catch(() => null);
        if (!current() || (response?.st === false && !response.transport_error))
          return false;
        // Запись могла пройти даже при обрыве связи. До нового чтения нельзя
        // отправлять старую копию профиля вместе со следующей правкой.
        profileRequest = undefined;
        set({ profileNeedsRefresh: true });
        if (response?.st !== true || response.transport_error) return false;
        await get().getUserInfo(this_module, city, userToken, true);
        if (!current() || needsRefresh()) return false;
        const saved = get().userInfo;
        const confirmed =
          String(saved.id) === String(user.id) &&
          (changes.mail == null ||
            (saved.mail ?? '').trim() === changes.mail) &&
          (changes.name == null || saved.name === changes.name) &&
          (changes.spam == null ||
            Number(saved.spam) === Number(changes.spam)) &&
          (changes.date_bir_full == null ||
            saved.date_bir_full === changes.date_bir_full);
        if (!confirmed) set({ profileNeedsRefresh: true });
        return confirmed;
      })()
        .catch(() => false)
        .finally(() => {
          if (profileUpdate?.result === result) profileUpdate = undefined;
        });
      profileUpdate = { revision, result };
      return result;
    },

    getOrder: async (this_module, city, userToken, order_id, point_id) => {
      if (!isCurrentSession(userToken, city)) return;
      if (get().openModal) get().closeOrder();
      const revision = ++orderRevision;
      const json = await api(this_module, {
        type: 'get_order',
        city_id: city,
        user_id: userToken,
        order_id,
        point_id,
      });
      if (
        revision !== orderRevision ||
        !isCurrentSession(userToken, city) ||
        json?.st === false ||
        !json?.order
      )
        return;

      set({
        modalOrder: { ...json, order: { ...json.order, order_id, point_id } },
        openModal: true,
        openModalDelete: false,
        dataOrder: { order_id, point_id },
      });
    },

    getOrderRefresh: async (
      this_module,
      city,
      userToken,
      order_id,
      point_id
    ) => {
      const current = get().modalOrder.order;
      order_id ??= current?.order_id;
      point_id ??= current?.point_id;
      if (
        !get().openModal ||
        get().openModalDelete ||
        !order_id ||
        !point_id ||
        current?.order_id !== order_id ||
        current.point_id !== point_id ||
        !isCurrentSession(userToken, city)
      )
        return;

      const revision = ++orderRevision;
      const json = await api(this_module, {
        type: 'get_order',
        city_id: city,
        user_id: userToken,
        order_id,
        point_id,
        __background: true,
      });
      if (
        revision !== orderRevision ||
        !isCurrentSession(userToken, city) ||
        json?.st === false ||
        !json?.order
      )
        return;

      set({
        modalOrder: { ...json, order: { ...json.order, order_id, point_id } },
      });
    },

    closeOrder: () => {
      orderRevision++;
      set({
        openModal: false,
        openModalDelete: false,
        modalOrder: {},
        dataOrder: null,
      });
    },
    openModalDel: (order_id, point_id) => {
      orderRevision++;
      set({
        openModalDelete: true,
        dataOrder: order_id && point_id ? { order_id, point_id } : null,
      });
    },
    closeModalDel: () => {
      orderRevision++;
      set({
        openModalDelete: false,
        dataOrder: null,
      });
    },
    closeModalAddr: () => {
      get().clearAddr();
      set({
        isOpenModalAddr: false,
        openModalAddress: false,
      });
    },
    openModalAddr: async (id, city = '') => {
      set({ isOpenModalAddr: true, streetId: id });
      return get().getMapMobile(id, city);
    },
    orderDel: async (this_module, userToken, text) => {
      if (!isCurrentSession(userToken)) return;
      if (!text || !text.trim()) {
        stores.header
          .getState()
          .setActiveModalAlert(true, 'Укажите причину отмены заказа', false);
        return;
      }

      const { order_id, point_id } = resolveOrderIds(get);

      if (!order_id || !point_id) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Откройте заказ заново и попробуйте отменить ещё раз',
            false
          );
        return;
      }

      const data = {
        type: 'close_order' as const,
        user_id: userToken,
        ans: text,
        order_id,
        point_id,
      };

      const revision = ++orderRevision;
      const json = await api(this_module, data);
      if (revision !== orderRevision || !isCurrentSession(userToken)) return;

      if (json?.st === true) {
        const cityId = stores.cities.getState().thisCity;

        get().closeOrder();
        if (cityId)
          get().getOrderList('zakazy', cityId, userToken, { force: true });

        reachGoal('del_order', undefined, cityId ?? undefined);
      } else {
        stores.header.getState().setActiveModalAlert(true, json?.text, false);
      }
    },

    // Принимать можно только варианты последней проверки текущего черновика.
    setAddress: (address) => {
      const candidates = get().addressCandidates;
      if (
        !address ||
        !candidates ||
        candidates.revision !== get().addressRevision ||
        !candidates.addrs.includes(address)
      )
        return false;
      const addressInput = getAddressLabel(address);
      const center = getDeliveryCoordinates(address);
      set({
        chooseAddrStreet: address,
        addressInput,
        choose_street: '',
        center_map: center
          ? {
              center,
              zoom: window.innerWidth < 601 ? 10.6 : 11.5,
              controls: [],
            }
          : null,
        street_id: Number(address?.id),
        openModalGetAddress: false,
        addressVerifiedKey: addressVerificationKey(
          addressInput,
          get().addressEntrance,
          get().active_city
        ),
        addressCandidates: null,
      });
      return true;
    },

    checkStreet: (street, home, pd, city_id) => {
      const label = getAddressLabel({ street, home });
      get().setAddressInput(label);
      get().setAddressEntrance(pd);
      const key = addressVerificationKey(label, pd, city_id);
      const pending = get().addressPending;
      if (pending?.key === key) return pending.promise;
      const revision = get().addressRevision + 1;
      set({
        addressRevision: revision,
        chooseAddrStreet: {},
        street_id: 0,
        addressVerifiedKey: null,
        addressCandidates: null,
        addressSuggestionRevision: get().addressSuggestionRevision + 1,
        street_list: [],
        choose_street: label,
        is_fetch: false,
      });
      if (!String(home ?? '').trim() || !String(street ?? '').trim()) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Укажите улицу и номер дома, например: улица Маршала Жукова, 58',
            false
          );
        stores.header.getState().showLoad(false);
        return Promise.resolve(false);
      }
      const city = get().active_city;
      const current = () =>
        get().addressRevision === revision && get().active_city === city;
      set({ is_fetch: true });
      stores.header.getState().showLoad(true);
      const promise = (async () => {
        try {
          const json = await api('profile', {
            type: 'check_street' as const,
            city_id,
            street: String(street).trim(),
            pd: String(pd ?? '').trim(),
            home,
          });
          if (!current()) return false;
          if (json?.st === false) {
            showCheckoutApiError(
              stores,
              json,
              'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.'
            );
            return false;
          }
          const addrs = json?.addrs ?? [];
          if (addrs.length === 1) {
            const address = addrs[0];
            if (address.home && !sameAddressHouse(home, address.home)) {
              showCheckoutApiError(
                stores,
                null,
                'Найден другой номер дома. Проверьте адрес и уточните номер дома.'
              );
              return false;
            }
            const addressInput = getAddressLabel(address) || label;
            const center = getDeliveryCoordinates(address);
            if (
              String(pd ?? '').trim() &&
              !address?.addressLine?.includes('подъезд')
            ) {
              stores.header
                .getState()
                .setActiveModalAlert(
                  true,
                  'Дом найден. Точное расположение подъезда на карте не определено — указанный номер сохранится.',
                  false
                );
            }
            set({
              chooseAddrStreet: address,
              addressInput,
              choose_street: '',
              center_map: center
                ? {
                    center,
                    zoom: window.innerWidth < 601 ? 10.6 : 11.5,
                    controls: [],
                  }
                : null,
              openModalGetAddress: false,
              street_id: Number(address?.id),
              addressVerifiedKey: addressVerificationKey(
                addressInput,
                pd,
                city_id
              ),
            });
            return Number(address?.id) > 0;
          }
          if (addrs.length > 1) {
            set({ addressCandidates: { revision, addrs } });
            stores.header.getState().setActiveModalSelectAddress(true, addrs);
          } else {
            showCheckoutApiError(
              stores,
              json,
              'Адрес не найден, или указан не точно'
            );
          }
          return false;
        } catch {
          if (current())
            showCheckoutApiError(
              stores,
              null,
              'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.'
            );
          return false;
        } finally {
          if (current()) {
            set({ is_fetch: false, addressPending: null });
            stores.header.getState().showLoad(false);
          }
        }
      })();
      set({ addressPending: { key, promise } });
      return promise;
    },

    setClearAddr: () => {
      set({
        choose_street: '',
        addressInput: '',
        addressEntrance: '',
        chooseAddrStreet: {},
        street_id: 0,
        street_list: [],
        addressRevision: get().addressRevision + 1,
        addressSuggestionRevision: get().addressSuggestionRevision + 1,
        addressInitRevision: get().addressInitRevision + 1,
        addressLoadState: 'idle',
        addressVerifiedKey: null,
        addressPending: null,
        addressCandidates: null,
        is_fetch: false,
      });
      stores.header.getState().setActiveModalSelectAddress(false, []);
      stores.header.getState().showLoad(false);
    },

    saveNewAddr: async (
      pd,
      domophome,
      et,
      kv,
      comment,
      token,
      is_main,
      nameAddr,
      city_id
    ) => {
      if (get().is_fetch_save_new_addr === true) {
        return;
      }

      const session = get().sessionRevision;
      set({ is_fetch_save_new_addr: true });
      try {
        if (city_id == null || Number(city_id) !== Number(get().active_city))
          return;
        get().setAddressEntrance(pd);
        if (
          !(await get().verifyAddressInput()) ||
          session !== get().sessionRevision
        )
          return;
        const verified = get();
        const verificationKey = addressVerificationKey(
          verified.addressInput,
          verified.addressEntrance,
          city_id
        );
        if (
          verified.addressVerifiedKey !== verificationKey ||
          !(verified.street_id > 0)
        )
          return;
        const data = {
          type: 'save_new_addr' as const,
          token: token,
          city_id: city_id,
          street: JSON.stringify({ id: verified.street_id }), //JSON.stringify( get().chooseAddrStreet ),
          pd: verified.addressEntrance,
          domophome: domophome === true ? 1 : 0,
          et: et,
          kv: kv,
          comment: comment,
          is_main: is_main === true ? 1 : 0,
          nameAddr: nameAddr,
        };

        const json = await api('profile', data);
        if (session !== get().sessionRevision) return;

        if (json?.st === true) {
          applySavedAddress(
            verified,
            token,
            city_id,
            kv,
            json.addr?.id,
            json.addr
          );
        } else {
          stores.header.getState().setActiveModalAlert(true, json?.text, false);
        }
      } catch {
        if (session !== get().sessionRevision) return;
        showCheckoutApiError(
          stores,
          null,
          'Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.'
        );
      } finally {
        if (session === get().sessionRevision)
          set({ is_fetch_save_new_addr: false });
      }
    },
    updateAddr: async (
      pd,
      domophome,
      et,
      kv,
      comment,
      token,
      is_main,
      nameAddr,
      city_id
    ) => {
      if (get().is_fetch_save_new_addr === true) {
        return;
      }

      const session = get().sessionRevision;
      set({ is_fetch_save_new_addr: true });
      try {
        if (city_id == null || Number(city_id) !== Number(get().active_city))
          return;
        get().setAddressEntrance(pd);
        if (
          !(await get().verifyAddressInput()) ||
          session !== get().sessionRevision
        )
          return;
        const verified = get();
        const addressId = verified.infoAboutAddr?.id;
        if (addressId == null) return;
        const verificationKey = addressVerificationKey(
          verified.addressInput,
          verified.addressEntrance,
          city_id
        );
        if (
          verified.addressVerifiedKey !== verificationKey ||
          !(verified.street_id > 0)
        )
          return;
        const data = {
          type: 'update_addr' as const,
          token: token,
          city_id: city_id,
          street: JSON.stringify({ street_id: verified.street_id }),
          pd: verified.addressEntrance,
          domophome: domophome === true ? 1 : 0,
          et: et,
          kv: kv,
          id: addressId,
          comment: comment,
          is_main: is_main === true ? 1 : 0,
          nameAddr: nameAddr,
        };

        const json = await api('profile', data);
        if (session !== get().sessionRevision) return;

        if (json?.st === true) {
          applySavedAddress(verified, token, city_id, kv, addressId);
        } else {
          stores.header.getState().setActiveModalAlert(true, json?.text, false);
        }
      } catch {
        if (session !== get().sessionRevision) return;
        showCheckoutApiError(
          stores,
          null,
          'Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.'
        );
      } finally {
        if (session === get().sessionRevision)
          set({ is_fetch_save_new_addr: false });
      }
    },
    delAddr: async (addr_id, token) => {
      const city = stores.cities.getState().thisCity || get().city;
      if (!city || !isCurrentSession(token, city)) return;
      const session = get().sessionRevision;
      const json = await api('profile', {
        type: 'del_my_addr',
        city_id: city,
        token,
        addr_id,
      });
      if (session !== get().sessionRevision || !isCurrentSession(token, city))
        return;
      if (json?.st !== true) {
        showCheckoutApiError(
          stores,
          json,
          'Не удалось удалить адрес. Попробуйте ещё раз.'
        );
        return;
      }

      const keep = (address: Address) => String(address.id) !== String(addr_id);
      set({ streets: get().streets.filter(keep) });
      const cart = stores.cart.getState();
      stores.cart.setState({ addrList: cart.addrList.filter(keep) });
      if (cart.orderAddr && !keep(cart.orderAddr)) cart.setAddrDiv(null);
      await Promise.all([
        get().getUserInfo('profile', city, token, true),
        cart.getMySavedAddr(city),
      ]);
    },
    updateStreetList: async (city_id) => {
      if (city_id === null || city_id == '') {
        return;
      }

      const data = {
        type: 'get_city_street_zone' as const,
        city_id: city_id,
      };

      const session = get().sessionRevision;
      const json = await api('profile', data);
      if (session !== get().sessionRevision) return;

      set({
        allStreets: Array.isArray(json?.streets) ? json.streets : [],
        zones: Array.isArray(json?.zones) ? json.zones : [],
        //chooseAddrStreet: {}
      });

      //get().setMapZone(json.zones, json.city_center)
    },
    clearAddr: () => {
      get().setClearAddr();
      set({ infoAboutAddr: null });
    },

    setMapZone: (zones, city_center) => {
      const map = get().thisMAP;
      if (!map?.geoObjects) {
        captureMapStateIssue('Profile map instance is unavailable', {
          source: 'useProfileStore.setMapZone',
        });
        return;
      }

      if (
        !withYMapsReady(
          () => {
            if (get().thisMAP !== map) return;
            map.geoObjects.removeAll();

            zones.forEach((zone) => {
              if (!zone.zone) return;
              map.geoObjects.add(
                new window.ymaps.Polygon(
                  [zone.zone],
                  {
                    address: '',
                    raion: '',
                  },
                  {
                    fillColor: 'rgba(53, 178, 80, 0.15)',
                    strokeColor: '#35B250',
                    strokeWidth: 5,
                  }
                )
              );
            });

            map.setCenter([city_center[0], city_center[1]], 11);
          },
          {
            source: 'useProfileStore.setMapZone',
          }
        )
      ) {
        return;
      }
    },
    setAddrPoint: (point) => {
      const map = get().thisMAP;
      if (!map?.geoObjects) {
        captureMapStateIssue('Profile map instance is unavailable', {
          source: 'useProfileStore.setAddrPoint',
        });
        return;
      }

      if (
        !withYMapsReady(
          () => {
            if (get().thisMAP !== map) return;
            const objectManager = new window.ymaps.ObjectManager({});

            const json2 = {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  id: -1,
                  geometry: {
                    type: 'Point',
                    coordinates: [point[0], point[1]],
                  },
                },
              ],
            };

            objectManager.objects.options.set({
              iconLayout: 'default#image',
              iconImageHref: '/Frame.png',
            });

            objectManager.add(json2);

            map.geoObjects.add(objectManager);
          },
          {
            source: 'useProfileStore.setAddrPoint',
          }
        )
      ) {
        return;
      }
    },
    delAddrPoint: () => {
      const geoObjects = get().thisMAP?.geoObjects;
      if (!geoObjects) return;
      geoObjects.each(function (object) {
        if (object['geometry'] === null) {
          geoObjects.remove(object);
        }
      });
    },
    saveUserActions: async (event, param, price = 0, item_id = 0) => {
      // choose_tag_text
      // choose_tag
      // open_page_false - устаревший баннер ( стр Акции )
      // open_page_banner ( стр Акции )
      // open_banner_home
      // open_item_home
      // user_log_out
      // user_log_in
      // plus_item
      // minus_item
      // remove_promo
      // check_promo

      const city = stores.cities.getState().thisCity ?? '';
      const { token, token_tmp } = stores.header.getState();
      const trackEvent = createMetrikaTracker(city);

      if (event == 'plus_item') {
        trackEvent('add_item', {
          productId: param,
          price: price,
          item_id: item_id,
        });
      }

      if (event == 'open_item_home') {
        trackEvent('open_item', {
          productId: param,
          price: price,
          item_id: item_id,
        });
      }

      if (event == 'open_card') {
        trackEvent('open_card', {
          price: price,
        });
      }

      if (event == 'cart_confirm') {
        trackEvent('cart_confirm', {
          price: price,
        });
      }

      if (event == 'true_pay_online_order') {
        trackEvent('true_pay_online_order', {
          price: price,
        });
      }

      const normalizeActionData = (value: unknown) => {
        if (value === null || typeof value === 'undefined') {
          return '';
        }

        let rawValue = '';

        if (typeof value === 'string') {
          rawValue = value;
        } else {
          try {
            rawValue = JSON.stringify(value);
          } catch {
            rawValue = String(value);
          }
        }

        const normalized = rawValue.replace(/\s+/g, ' ').trim();

        if (normalized.length === 0) {
          return '';
        }

        if (/[<>"'{}\[\]\n\r\t]/.test(normalized)) {
          return `enc:${encodeURIComponent(normalized).slice(0, 472)}`;
        }

        return normalized.slice(0, 480);
      };

      const data = {
        type: 'save_user_actions' as const,
        user_id: token,
        user_token: token_tmp ?? '',
        city_id: city,
        event: event,
        data: normalizeActionData(param),
      };

      await api('profile', data);
    },
  });
}
