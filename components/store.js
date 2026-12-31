import { createWithEqualityFn } from 'zustand/traditional';
import { shallow } from 'zustand/shallow';
import { persist, createJSONStorage } from 'zustand/middleware';

import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import isoWeek from 'dayjs/plugin/isoWeek';
import * as Sentry from '@sentry/nextjs';
dayjs.extend(isoWeek);
dayjs.locale('ru');

import {
  api,
  apiAddress,
  beginPaymentFlow,
  endPaymentFlow,
  getPaymentFlowId,
  trackPaymentClientEvent,
} from './api.js';
import {
  buildStreetAddress,
  getAddressLabel,
  getDeliveryCoordinates,
  parseAddressInput,
  addressVerificationKey,
  sameAddressHouse,
} from '@/utils/streetAddress';

import useYandexMetrika from './useYandexMetrika';
import {
  getClientNetworkContext,
  waitForYMapsReady,
} from '@/utils/clientMonitoring';
import { ensureYMapsLoaded } from '@/utils/yandexMapsLoader';
import {
  reachGoal,
  reachGoalMain,
  setUserIdAll,
  buildPurchasePayload,
  trackPurchase,
} from '@/utils/metrika';
import {
  createPaidOrderConfirmation,
  paidCartKey,
} from '@/utils/paidOrderConfirmation';
import { createOrderHistoryActions } from '@/utils/orderHistory';
import { getHolidayHoursHeight } from '@/utils/holidayHours';
import { getVisitIds, trackUmami } from '@/utils/umami';
import { trackCheckoutStep } from '@/utils/checkoutSteps';
import { checkoutIdFor, clearCheckoutId } from '@/utils/checkoutIdentity';
import {
  CART_RECOMMENDATION_EXPERIMENT,
  getCartRecommendationMode,
  getRecommendationExperiment,
  getRecommendationLimit,
  isRecommendationsEnabled,
  selectRecommendationPointId,
} from '@/utils/recommendations';
import { notifyRecommendationAdded } from '@/utils/recommendationFeedback';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  getSessionStorageItem,
  removeLocalStorageItem,
  removeSessionStorageItem,
  setLocalStorageItem,
  setSessionStorageItem,
} from '@/utils/browserStorage';
import {
  getCartDisplayRows,
  getCityExtras,
  getExtraCount,
  getExtraItemId,
} from '@/utils/cartExtras';
import { reconcileCartItems } from '@/utils/cityCart';
import { smsResendSeconds } from '@/utils/authRetryAfter.mjs';

// Телефон из маски «8 (000) 000-00-00» → «80000000000».
const authNumber = (value = '') => String(value).replace(/[\s()_-]/g, '');
import { updateRouteQuery } from '@/utils/routeQuery';
import {
  clearPendingSbpOrder,
  getPendingSbpOrder,
  isSbpPaymentConfirmed,
  savePendingSbpOrder,
  sbpConfirmationUrl,
} from '@/utils/sbpPayment';

import Cookies from 'js-cookie';
import {
  CARD_SCRIPT_TIMEOUT_MS,
  CHECKOUT_WIDGET_SCRIPT_CONTEXT,
  ensureYooMoneyCheckoutWidget,
  getPaymentWidgetErrorCode,
} from '@/utils/checkoutWidgetLoader';
import {
  cardCheckoutFingerprint,
  readCardCheckoutRequest,
  saveCardCheckoutRequest,
  clearCardCheckoutRequest,
  hostedCardConfirmationUrl,
} from '@/utils/cardCheckout';

function captureMapStateIssue(message, extra = {}) {
  Sentry.captureMessage(message, {
    level: 'error',
    tags: {
      kind: 'maps_state_error',
    },
    extra: {
      ...extra,
      ...getClientNetworkContext(),
    },
  });
}

function showCheckoutApiError(response, fallbackText) {
  const text =
    response?.st === false && response?.text ? response.text : fallbackText;

  useHeaderStoreNew.getState().setActiveModalAlert(true, text, false);
}

// Загрузка слотов предзаказа: номер последнего запроса (ответы более ранних
// не применяются) и запрос, который ещё выполняется (такой же не дублируем).
let timesPredRequestId = 0;
let timesPredPending = null;

function getPaymentWidgetErrorText(error) {
  const code = String(
    error?.error?.code || error?.code || error?.status || error?.type || ''
  ).toLowerCase();

  if (code === 'internal_service_error') {
    return 'Сервис оплаты временно недоступен. Попробуйте ещё раз через несколько минут.';
  }

  return 'Не удалось открыть форму оплаты. Попробуйте ещё раз или выберите другой способ оплаты.';
}

function getStreetMapCenterFromJson(json) {
  const zone = Array.isArray(json?.zones) ? json.zones[0]?.xy_center_map : null;
  for (const xy of [
    json?.this_info?.xy,
    json?.city_center,
    zone ? [zone.latitude, zone.longitude] : null,
  ]) {
    const center = getDeliveryCoordinates({ xy });
    if (center) return center;
  }
  return null;
}

function shouldReportMissingStreetMapCenter(streetId) {
  return Number(streetId) > 0;
}

function syncSentryUser(user, city = null) {
  if (!user?.id) {
    Sentry.setUser(null);
    Sentry.setTag('auth_state', 'guest');
    Sentry.setContext('account', {
      authState: 'guest',
    });

    if (city != null) {
      Sentry.setTag('city_id', String(city));
    }

    return;
  }

  Sentry.setUser({
    id: String(user.id),
  });
  Sentry.setTag('auth_state', 'authorized');

  if (city != null) {
    Sentry.setTag('city_id', String(city));
  }

  Sentry.setContext('account', {
    authState: 'authorized',
    hasEmail: Boolean(user.mail),
    hasBirthday: Boolean(
      user.date_bir_full || (user.date_bir_d && user.date_bir_m)
    ),
    marketingOptIn: Number(user.spam) === 1,
  });
}

function withYMapsReady(callback, extra = {}) {
  if (typeof window === 'undefined') {
    return false;
  }

  const ymapsApi = window.ymaps;

  if (ymapsApi && typeof ymapsApi.ready === 'function') {
    ymapsApi.ready(callback);
    return true;
  }

  void ensureYMapsLoaded()
    .then(() => waitForYMapsReady())
    .then((ready) => {
      if (ready && window.ymaps && typeof window.ymaps.ready === 'function') {
        window.ymaps.ready(callback);
        return;
      }

      const network = getClientNetworkContext();
      if (network.online !== false) {
        captureMapStateIssue('Yandex Maps API is unavailable', extra);
      }
    });

  return true;
}

const BANNERS_CACHE_TTL_MS = 10000;
let bannersInFlightPromise = null;
let bannersInFlightKey = '';
const FOOTER_CACHE_TTL_MS = 30000;
let footerInFlightPromise = null;
let footerInFlightKey = '';
const ITEMS_CAT_CACHE_TTL_MS = 15000;
const ITEMS_CAT_LOCAL_CACHE_PREFIX = 'itemsCatCacheV2:';
const ITEMS_CAT_LOCAL_CACHE_TTL_MS = 1000 * 60 * 60 * 12;
let itemsCatInFlightPromise = null;
let itemsCatInFlightKey = '';
function getItemsCatCacheKey(city = '') {
  const safeCity = String(city ?? '')
    .trim()
    .toLowerCase();
  return safeCity.length > 0
    ? `${ITEMS_CAT_LOCAL_CACHE_PREFIX}${safeCity}`
    : '';
}

function readItemsCatCache(city = '') {
  const cacheKey = getItemsCatCacheKey(city);
  if (!cacheKey) return null;

  const payload = getLocalStorageJson(cacheKey, null);
  if (!payload || typeof payload !== 'object') return null;

  const loadedAt = Number(payload?.loadedAt || 0);
  if (!Number.isFinite(loadedAt) || loadedAt <= 0) return null;

  if (Date.now() - loadedAt > ITEMS_CAT_LOCAL_CACHE_TTL_MS) {
    removeLocalStorageItem(cacheKey);
    return null;
  }

  const category = Array.isArray(payload?.category) ? payload.category : [];
  const items = Array.isArray(payload?.items) ? payload.items : [];

  if (!category.length || !items.length) return null;

  return {
    category,
    items,
    loadedAt,
  };
}

function saveItemsCatCache(city = '', category = [], items = []) {
  const cacheKey = getItemsCatCacheKey(city);
  if (!cacheKey) return false;

  const safeCategory = Array.isArray(category) ? category : [];
  const safeItems = Array.isArray(items) ? items : [];

  if (!safeCategory.length || !safeItems.length) return false;

  return setLocalStorageItem(
    cacheKey,
    JSON.stringify({
      loadedAt: Date.now(),
      category: safeCategory,
      items: safeItems,
    })
  );
}

function getCartItemIdsForRecommendations() {
  const items = useCartStore.getState().items;
  const cartItems = Array.isArray(items) ? items : [];

  return [
    ...new Set(
      cartItems
        .filter((item) => Number(item?.count ?? 0) > 0)
        .map((item) => item?.item_id ?? item?.id)
        .filter((id) => id !== undefined && id !== null && String(id) !== '')
        .map((id) => String(id))
    ),
  ];
}

function getCartJsonForRecommendations() {
  const items = useCartStore.getState().items;
  const cartItems = Array.isArray(items) ? items : [];

  return cartItems
    .filter((item) => Number(item?.count ?? 0) > 0)
    .map((item) => ({
      item_id: Number(item?.item_id ?? item?.id),
      count: Number(item?.count ?? 0),
    }))
    .filter((item) => Number.isFinite(item.item_id) && item.item_id > 0);
}

function getEmptyRecommendationsResponse() {
  return {
    recommendations: [],
    rec_uuid: '',
  };
}

function getRecommendationResponseUuid(response = {}) {
  return String(response?.uuid || response?.rec_id || response?.rec_uuid || '');
}

function getRecommendationCityId(city) {
  const cityNumber = Number(city);

  if (Number.isFinite(cityNumber) && cityNumber > 0) {
    return cityNumber;
  }

  const cityList = useCitiesStore.getState().thisCityList;
  const currentCity = Array.isArray(cityList)
    ? cityList.find(
        (item) =>
          String(item?.link) === String(city) ||
          String(item?.id) === String(city) ||
          String(item?.name) === String(city)
      )
    : null;
  const currentCityId = Number(currentCity?.id);

  return Number.isFinite(currentCityId) && currentCityId > 0
    ? currentCityId
    : 0;
}

function getFilledRecommendationValue(...values) {
  return values.find(
    (value) =>
      value !== undefined && value !== null && String(value).trim().length > 0
  );
}

function findCatalogItemForRecommendation(item = {}) {
  const itemId = String(item?.item_id ?? item?.id ?? '');
  const cartState = useCartStore.getState();
  const homeState = useHomeStore.getState();
  const allItems = cartState?.allItems;
  const cartItems = cartState?.items;
  const catsItems = homeState?.CatsItems;

  if (!itemId) {
    return null;
  }

  const findById = (items = []) =>
    items.find(
      (catalogItem) =>
        String(catalogItem?.id ?? catalogItem?.item_id ?? '') === itemId
    ) || null;

  const catsMatches = Array.isArray(catsItems)
    ? catsItems.reduce((matches, cat) => {
        const foundItem = findById(Array.isArray(cat?.items) ? cat.items : []);

        if (foundItem) {
          matches.push({
            ...foundItem,
            cat_id: foundItem?.cat_id ?? cat?.id,
            cat_name: foundItem?.cat_name ?? cat?.name,
          });
        }

        return matches;
      }, [])
    : [];
  const candidates = [
    Array.isArray(allItems) ? findById(allItems) : null,
    ...catsMatches,
    Array.isArray(cartItems) ? findById(cartItems) : null,
  ].filter(Boolean);

  if (!candidates.length) {
    return null;
  }

  return candidates.slice().sort((a, b) => {
    const score = (catalogItem = {}) =>
      [
        catalogItem?.count_part_new,
        catalogItem?.count_part,
        catalogItem?.weight,
        catalogItem?.size_pizza,
        catalogItem?.cat_id,
      ].filter(
        (value) =>
          value !== undefined &&
          value !== null &&
          String(value).trim().length > 0
      ).length;

    return score(b) - score(a);
  })[0];
}

function normalizeRecommendationItem(item = {}) {
  const catalogItem = findCatalogItemForRecommendation(item);
  const itemId =
    item?.item_id ?? item?.id ?? catalogItem?.id ?? catalogItem?.item_id;

  return {
    ...catalogItem,
    ...item,
    id: catalogItem?.id ?? item?.id ?? itemId,
    item_id: itemId,
    name: getFilledRecommendationValue(item?.name, catalogItem?.name),
    img_app: getFilledRecommendationValue(item?.img_app, catalogItem?.img_app),
    price: getFilledRecommendationValue(
      item?.price,
      item?.one_price,
      catalogItem?.price,
      catalogItem?.one_price
    ),
    one_price: getFilledRecommendationValue(
      item?.one_price,
      item?.price,
      catalogItem?.one_price,
      catalogItem?.price
    ),
    count: item?.count ?? 0,
    cat_id: getFilledRecommendationValue(item?.cat_id, catalogItem?.cat_id),
    cat_name: getFilledRecommendationValue(
      item?.cat_name,
      catalogItem?.cat_name
    ),
    count_part_new: getFilledRecommendationValue(
      item?.count_part_new,
      catalogItem?.count_part_new,
      item?.count_part,
      catalogItem?.count_part
    ),
    count_part: getFilledRecommendationValue(
      item?.count_part,
      catalogItem?.count_part
    ),
    weight: getFilledRecommendationValue(item?.weight, catalogItem?.weight),
    size_pizza: getFilledRecommendationValue(
      item?.size_pizza,
      catalogItem?.size_pizza
    ),
    reason: item?.reason,
    score: item?.score,
    components: item?.components,
  };
}

function normalizeProductRecommendations(product = {}, { city, itemId } = {}) {
  if (!product || typeof product !== 'object') {
    return product;
  }

  const normalizedProduct = product;

  if (!isRecommendationsEnabled()) {
    return {
      ...normalizedProduct,
      recommendations: [],
      rec_uuid: '',
    };
  }

  const hasRecommendations = Object.prototype.hasOwnProperty.call(
    normalizedProduct,
    'recommendations'
  );
  const apiRecommendations = Array.isArray(normalizedProduct?.recommendations)
    ? normalizedProduct.recommendations
    : [];
  const recommendationsSource = hasRecommendations ? apiRecommendations : [];
  const recommendations = recommendationsSource.map((recommendation) =>
    normalizeRecommendationItem(recommendation)
  );

  return {
    ...normalizedProduct,
    recommendations,
    rec_uuid: getRecommendationResponseUuid(normalizedProduct),
  };
}

function normalizeRecommendationsResponse(response = {}, surface) {
  if (!isRecommendationsEnabled(surface)) {
    return getEmptyRecommendationsResponse();
  }

  const hasRecommendations = Object.prototype.hasOwnProperty.call(
    response || {},
    'recommendations'
  );
  const hasItems = Object.prototype.hasOwnProperty.call(
    response || {},
    'items'
  );
  const apiRecommendations = Array.isArray(response?.recommendations)
    ? response.recommendations
    : [];
  const apiItems = Array.isArray(response?.items) ? response.items : [];
  const recommendationsSource = hasRecommendations
    ? apiRecommendations
    : hasItems
      ? apiItems
      : [];
  const recommendations = recommendationsSource.map((recommendation) =>
    normalizeRecommendationItem(recommendation)
  );
  const recUuid = getRecommendationResponseUuid(response);

  return {
    recommendations,
    rec_uuid: recUuid,
  };
}

async function fetchRecommendations({
  city,
  itemId = 0,
  surface,
  limit,
  cart = getCartJsonForRecommendations(),
  cartExperimentRequest,
} = {}) {
  if (!isRecommendationsEnabled(surface)) {
    return getEmptyRecommendationsResponse();
  }

  const data = {
    type: 'save_user_actions_rec',
    user_id: useHeaderStoreNew.getState().token,
    action: 'get',
    surface,
    platform: 'site',
    point_id: selectRecommendationPointId(useCartStore.getState()),
    city_id: getRecommendationCityId(city),
    item_id: Number(itemId) || 0,
    cart: JSON.stringify(cart),
    limit,
    ...cartExperimentRequest,
    __background: true,
    __disableRetry: true,
    __timeoutMs: 4500,
  };

  try {
    const response = await api('profile', data);

    return response;
  } catch (error) {
    return getEmptyRecommendationsResponse();
  }
}

function sendRecommendationAction({
  city,
  itemId,
  recUuid,
  action,
  surface,
  position = 0,
  cartExperiment,
} = {}) {
  if (
    !isRecommendationsEnabled(surface) ||
    !itemId ||
    !recUuid ||
    !action ||
    !surface
  ) {
    return Promise.resolve(null);
  }

  const data = {
    type: 'save_user_actions_rec',
    uuid: recUuid,
    user_id: useHeaderStoreNew.getState().token,
    action,
    surface,
    platform: 'site',
    point_id: selectRecommendationPointId(useCartStore.getState()),
    city_id: getRecommendationCityId(city),
    item_id: itemId,
    position: Number(position) || 0,
    __background: true,
    __disableRetry: true,
  };

  if (action === 'opened' || action === 'added') {
    trackUmami(
      action === 'opened' ? 'recommendation_open' : 'recommendation_add',
      {
        ...(surface === 'cart_upsell'
          ? cartExperiment
          : getRecommendationExperiment()),
        surface,
        rec_uuid: recUuid,
        item_id: itemId,
        position: data.position > 0 ? data.position : undefined,
      }
    );
  }

  return api('profile', data)
    .then((response) => {
      return response;
    })
    .catch((error) => {
      return null;
    });
}

const hotStores =
  typeof globalThis !== 'undefined'
    ? (globalThis.__JACO_HOT_STORES__ = globalThis.__JACO_HOT_STORES__ || {})
    : null;

function reuseHotStore(key, store) {
  if (process.env.NODE_ENV === 'production' || !hotStores) {
    return store;
  }

  if (!hotStores[key]) {
    hotStores[key] = store;
  }

  return hotStores[key];
}

function hasDetailedItemsPayload(items = []) {
  const safeItems = Array.isArray(items) ? items : [];

  return safeItems.some((item) => {
    if (!item || typeof item !== 'object') return false;

    return (
      Object.prototype.hasOwnProperty.call(item, 'marc_desc') ||
      Object.prototype.hasOwnProperty.call(item, 'tmp_desc') ||
      Object.prototype.hasOwnProperty.call(item, 'count_part') ||
      Object.prototype.hasOwnProperty.call(item, 'count_part_new') ||
      Object.prototype.hasOwnProperty.call(item, 'weight') ||
      Object.prototype.hasOwnProperty.call(item, 'size_pizza')
    );
  });
}

export const useHeaderStoreNew = reuseHotStore(
  'header',
  createWithEqualityFn(
    (set, get) => ({
      activePage: '',
      openCityModal: false,
      openAuthModal: false,
      openBasket: false,

      errTextAuth: '',
      token: '',

      errTitle: '',
      errText1: '',
      errText2: '',

      is_sms: true,

      typeLogin: 'start',
      // typeLogin: 'startTestAuth',
      userName: '',

      timer: 89,
      timerPage: false,
      smsResendTimer: 89,
      canChooseAuthChannel: false,
      authCodeRequest: null,
      recoveryResetToken: '',
      // 'recovery' | 'register': общий сценарий «сначала код, потом пароль» (восстановление и регистрация).
      authIntent: 'recovery',
      setAuthIntent: (authIntent) => set({ authIntent }),

      preTypeLogin: '',
      loginLogin: '',
      pwdLogin: '',
      code: '',
      genPwd: '',
      loading: false,

      matches: null,

      openCityModalList: false,

      openModalAlert: false,
      textAlert: '',
      statusAlert: false,

      isAuth: 'none',

      yandexAuthLink: '',

      doubleClickSMS: false,

      openModalSelectAddress: false,
      chooseAddrStreet: [],

      isShowLoad: false,

      showClosePoint: false,

      YToken: '',

      checkSpam: false,
      typeAuth: 'sms',
      authCodeNotice: null,

      saveYToken(token) {
        set({ YToken: token });
      },

      setCheckSpam(is_spam) {
        set({ checkSpam: is_spam });
      },

      setShowClosePoint: (type) => {
        set({ showClosePoint: type });
      },

      showLoad: (is_show) => {
        set({
          isShowLoad: is_show,
        });
      },

      // открытие/закрытие модалки выбора адреса доставки при условии что есть два и более похожих адреса
      setActiveModalSelectAddress: (active, chooseAddrStreet) => {
        set({ openModalSelectAddress: active, chooseAddrStreet });
      },

      // установить таймер для формы авторизации
      setTimer: (timer) => {
        set({ timer });

        if (timer === 0) {
          set({ timerPage: true });
        } else {
          set({ timerPage: false });
        }
      },

      // установление таймера
      toTime: (seconds) => {
        let date = new Date(null);
        date.setSeconds(seconds);
        date.toISOString().substring(14, 19);
        return date.toISOString().substring(14, 19);
      },

      // открытие/закрытие модалки вывода сообщения на клиенте
      setActiveModalAlert: (active, textAlert, statusAlert) => {
        set({ openModalAlert: active, textAlert, statusAlert });
      },

      // установить шиирну экрана устройства, при открытии приложения
      setMatches: (matches) => {
        set({ matches });
      },

      setMatches11: (matches) => {
        set({ matches });
      },

      setActivePage: (page) => {
        set({ activePage: page });
      },

      // открытие меню со списком городов
      setActiveModalCityList: (active) => {
        set({ openCityModalList: active });
      },

      // открытие меню с выбором города
      setActiveModalCity: (active) => {
        set({ openCityModal: active });
      },

      // открытие модального окна формы авторизации
      setActiveModalAuth: (active) => {
        set({ openAuthModal: active });

        if (active === true) {
          set({
            typeLogin: 'start',
            loginLogin: '',
            pwdLogin: '',
            canChooseAuthChannel: false,
            authCodeRequest: null,
          });
        }
      },

      // навигация между формами авторизации
      navigate: (typeLogin) => {
        // if (typeLogin === 'create' || typeLogin === 'resetPWD') {
        //   get().gen_password();
        // }

        set({
          typeLogin,
          errTextAuth: '',
          preTypeLogin: get().typeLogin,
          authCodeRequest: null,
        });
      },

      // закрытие форм авторизации
      closeModalAuth: () => {
        set({
          openAuthModal: false,
          canChooseAuthChannel: false,
          authCodeRequest: null,
          errTextAuth: '',
          typeLogin: 'start',
          // typeLogin: 'startTestAuth',
          preTypeLogin: '',
          loginLogin: '',
          pwdLogin: '',
          code: '',
          genPwd: '',
          timer: 89,
          timerPage: false,
        });
      },

      // изменение/введение логина/телефона
      changeLogin: (event) => {
        let data = event.target.value;

        if (parseInt(data[0]) == 9) {
          //data = data.slice(1);
          data = '8' + data;
        }

        if (data[0] == '+' && parseInt(data[1]) == '7') {
          data = data.slice(2);
          data = '8' + data;
        }

        if (parseInt(data[0]) == '7') {
          data = data.slice(1);
          data = '8' + data;
        }

        if (authNumber(data) !== authNumber(get().loginLogin)) {
          set({
            loginLogin: data,
            canChooseAuthChannel: false,
            authCodeRequest: null,
          });
        } else {
          set({ loginLogin: data });
        }
      },

      // установление пароля при авторизации
      setPwdLogin: (event) => {
        if (event) {
          set({ pwdLogin: event.target.value.replaceAll(' ', '') });
        } else {
          set({ pwdLogin: event });
        }
      },

      // запуск функции при нажатии enter в зависимости от формы авторизации
      checkLoginKey: (type, event) => {
        if (parseInt(event.keyCode) == 13) {
          if (parseInt(type) == 1) {
            get().logIn();
          }
          if (parseInt(type) == 2) {
            void (async () => {
              const isSent = await get().createProfile();

              if (isSent) {
                get().navigate('loginSMSCode');
                get().setTimer(get().smsResendTimer);
              }
            })();
          }

          if (parseInt(type) == 3) {
            get().sendsmsNewLogin();
          }

          // if (parseInt(type) == 4) {
          //   get().sendsmsNewLogin();
          // }
        }
      },

      // изменение/введение 4-х значного номера подтверждения
      changeCode: (code) => {
        code = code.replaceAll('•', '');

        set({ code });

        if (code.length < 4 || code === '') {
          set({ errTextAuth: '' });
        }

        if (code.length === 4) {
          get().checkCode();
        }
      },

      // генерация случаного пароля при регистарции
      // gen_password: () => {
      //   let genPwd = '';
      //   let symbols = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+?';
      //   for (let i = 0; i < 10; i++) {
      //     genPwd += symbols.charAt(Math.floor(Math.random() * symbols.length));
      //   }

      //   set({ genPwd });
      // },

      // проверка логина, кода при регистрации/логировании
      checkCode: async (codeArg) => {
        let login = get().loginLogin;

        login = login.split(' ').join('');
        login = login.split('(').join('');
        login = login.split(')').join('');
        login = login.split('-').join('');
        login = login.split('_').join('');

        const isSpecialUser = Cookies.get('isSpecialUser');

        let data = {
          type: 'check_profile',
          number: login,
          cod: codeArg ?? get().code,
        };

        if (isSpecialUser) {
          data.isSpecialUser = true;
        }

        const res = await api('auth', data);

        if (res?.st === false) {
          set({
            errTextAuth: res?.text,
          });

          get().setActiveModalAlert(true, res.text, false);

          return false;
        } else {
          set({
            errTextAuth: '',
            errTitle: '',
            errText1: '',
            errText2: '',
          });

          if (get().preTypeLogin === 'create') {
            set({
              typeLogin: 'finish',
            });
          } else {
            get().closeModalAuth();
          }

          set({
            errTextAuth: '',
            token: res?.token,
            userName: get().setNameUser(res?.name),

            isAuth: 'auth',
          });

          if (typeof window !== 'undefined') {
            setLocalStorageItem('token', res?.token);
            Cookies.set('token', res?.token, { expires: 60 }); //expires 7 days
          }

          return true;
        }
      },

      signOut: (city) => {
        useProfileStore.getState().saveUserActions('user_log_out', '');
        useProfileStore.getState().clearSecurityNotice();
        useCartStore.getState().resetPaidConfirmation();
        clearPendingSbpOrder();
        useCartStore.setState({ pendingSbpOrder: null });
        useProfileStore.getState().clearOrderList();
        syncSentryUser(null, city);

        removeLocalStorageItem('token');
        Cookies.remove('token');

        //window.location.href = '/' + city;

        set({
          isAuth: false,
          token: '',
        });
      },

      //логирование в форме регистрации
      logIn: async () => {
        set({ loading: true });

        let login = get().loginLogin;

        login = login.split(' ').join('');
        login = login.split('(').join('');
        login = login.split(')').join('');
        login = login.split('-').join('');
        login = login.split('_').join('');

        const data = {
          type: 'site_login',
          number: login,
          pwd: get().pwdLogin,
        };

        const json = await api('auth', data);

        if (json?.st === false) {
          set({
            errTextAuth: json?.text,
            loading: false,
          });

          get().setActiveModalAlert(true, json.text, false);
        } else {
          set({
            errTextAuth: '',
            is_sms: json?.is_sms,
            token: json?.token,
            userName: get().setNameUser(json?.name),
            openAuthModal: false,
            loading: false,
            isAuth: 'auth',
          });

          if (typeof window !== 'undefined') {
            useProfileStore.getState().saveUserActions('user_log_in', '');

            setLocalStorageItem('token', json?.token);
            Cookies.set('token', json?.token, { expires: 60 }); //expires 7 days
          }
        }
      },

      checkToken: async () => {
        if (typeof window !== 'undefined') {
          const token_session = getLocalStorageItem('token_tmp');

          if (token_session && token_session.length > 0) {
            const this_date = get().formatDate(new Date());

            const [session_, token_, date] = token_session.split('_');

            if (this_date !== date) {
              const ses_token =
                'session_' +
                Math.random().toString(36).substr(2, 16) +
                '_' +
                this_date;

              setLocalStorageItem('token_tmp', ses_token);
            }
          } else {
            const date = get().formatDate(new Date());

            const ses_token =
              'session_' +
              Math.random().toString(36).substr(2, 16) +
              '_' +
              date;

            setLocalStorageItem('token_tmp', ses_token);
          }

          const token = getLocalStorageItem('token');

          if (token && token.length > 0) {
            const data = {
              type: 'check_token',
              token: token,
            };

            const json = await api('auth', data);

            if (json?.st === false) {
              set({
                isAuth: 'none',
              });
            } else {
              useProfileStore.getState().setUser(json?.user);

              set({
                token: token,
                userName: get().setNameUser(json?.user?.name),
                // shortName: json?.user?.name ? json?.user?.name?.substring(0, 1).toUpperCase() + json?.user?.fam?.substring(0, 1).toUpperCase() : '',
                shortName: json?.user?.name
                  ? json?.user?.name?.substring(0, 1).toUpperCase()
                  : '',
                isAuth: 'auth',
              });

              setLocalStorageItem('token', token);
              Cookies.set('token', token, { expires: 60 }); //expires 7 days
            }

            return;
          }

          const token2 = Cookies.get('token');

          if (token2 && token2.length > 0) {
            const data = {
              type: 'check_token',
              token: token2,
            };

            const json = await api('auth', data);

            if (json?.st === false) {
              set({
                isAuth: 'none',
              });
            } else {
              useProfileStore.getState().setUser(json?.user);
              set({
                token: token2,
                userName: get().setNameUser(json?.user?.name),
                // shortName: json?.user?.name ? json?.user?.name?.substring(0, 1).toUpperCase() + json?.user?.fam?.substring(0, 1).toUpperCase() : '',
                shortName: json?.user?.name
                  ? json?.user?.name?.substring(0, 1).toUpperCase()
                  : '',
                isAuth: 'auth',
              });

              setLocalStorageItem('token', token2);
              Cookies.set('token', token2, { expires: 60 }); //expires 7 days
            }

            return;
          }
        }
      },

      formatDate(date) {
        var dd = date.getDate();
        if (dd < 10) dd = '0' + dd;

        var mm = date.getMonth() + 1;
        if (mm < 10) mm = '0' + mm;

        var yy = date.getFullYear();

        return yy + '-' + mm + '-' + dd;

        return dd + '.' + mm + '.' + yy;
      },

      requestAuthCode: async (data) => {
        if (get().authCodeRequest) {
          return false;
        }

        // Ответ от прежнего номера или уже закрытой формы не меняет текущий экран.
        const request = Symbol();
        set({ authCodeRequest: request });

        try {
          const json = await api('auth', data);

          if (get().authCodeRequest !== request) {
            return false;
          }

          const uncertainSms =
            json?.error_code === 'delivery_uncertain' && json.type === 'sms';
          if (json?.st === true || json?.code_sent === true || uncertainSms) {
            const seconds = smsResendSeconds(json);
            const channel = String(
              json.type || data.delivery_channel
            ).toLowerCase();
            set({
              canChooseAuthChannel: true,
              authCodeNotice: uncertainSms
                ? 'delivery_uncertain'
                : channel === 'voice' && json.sms_fallback === true
                  ? 'sms_fallback'
                  : null,
              typeAuth:
                channel === 'flashcall' || channel === 'auto'
                  ? 'voice'
                  : channel,
              errTextAuth: '',
              errTitle: '',
              errText1: '',
              errText2: '',
              smsResendTimer: seconds,
              timer: seconds,
              timerPage: false,
              recoveryResetToken: '',
              code: '',
            });
            return true;
          }

          if (json?.channel_selection_required === true) {
            set({ canChooseAuthChannel: true });
            if (json.error_code === 'delivery_channel_required') {
              return false;
            }
          }

          const message =
            json?.text || 'Не удалось получить код. Попробуйте позже.';
          set({ errTextAuth: message });
          get().setActiveModalAlert(true, message, false);
          return false;
        } catch {
          if (get().authCodeRequest === request) {
            get().setActiveModalAlert(
              true,
              'Проверьте соединение и попробуйте ещё раз.',
              false
            );
          }
          return false;
        } finally {
          if (get().authCodeRequest === request) {
            set({ authCodeRequest: null });
          }
        }
      },

      createProfile: (token, deliveryChannel = 'auto') =>
        get().requestAuthCode({
          type: 'create_profile',
          number: authNumber(get().loginLogin),
          delivery_channel: deliveryChannel,
          ...(token ? { token } : {}),
          ...(Cookies.get('isSpecialUser') ? { isSpecialUser: true } : {}),
        }),

      // защита
      // подтвреждение новой регистрации/изменения в существующий аккаунт
      sendsmsNewLogin: async ({ deliveryChannel, captchaToken } = {}) => {
        if (get().doubleClickSMS === true) {
          return;
        }

        set({
          doubleClickSMS: true,
        });

        let login = get().loginLogin;

        login = login.split(' ').join('');
        login = login.split('(').join('');
        login = login.split(')').join('');
        login = login.split('-').join('');
        login = login.split('_').join('');

        const data = {
          type: 'sendsmsrp',
          number: login,
          pwd: get().pwdLogin,
          ...(deliveryChannel ? { delivery_channel: deliveryChannel } : {}),
          ...(captchaToken ? { token: captchaToken } : {}),
        };

        try {
          const json = await api('auth', data);

          if (json?.st === true) {
            set({
              errTextAuth: '',
              errTitle: '',
              errText1: '',
              errText2: '',
              typeAuth: json?.type,
              smsResendTimer: smsResendSeconds(json),
            });

            set({ timerPage: false, timer: smsResendSeconds(json) });

            if (get().typeLogin !== 'loginSMSCode') {
              get().navigate('loginSMSCode');
            }

            return true;
          }

          const message =
            json?.text || 'Не удалось отправить код. Попробуйте позже.';
          set({ errTextAuth: message });
          get().setActiveModalAlert(true, message, false);

          return false;
        } catch {
          const message =
            'Не удалось отправить код. Проверьте соединение и попробуйте позже.';
          set({ errTextAuth: message });
          get().setActiveModalAlert(true, message, false);

          return false;
        } finally {
          setTimeout(() => {
            set({ doubleClickSMS: false });
          }, 300);
        }
      },

      // Восстановление пароля «сначала код, потом пароль», шаг 1: код без пароля.
      sendRecoveryCode: async ({
        deliveryChannel = 'auto',
        captchaToken,
      } = {}) => {
        const sent = await get().requestAuthCode({
          type: 'sendsmsrp',
          number: authNumber(get().loginLogin),
          delivery_channel: deliveryChannel,
          ...(captchaToken ? { token: captchaToken } : {}),
          ...(get().authIntent === 'register' ? { intent: 'register' } : {}),
        });

        if (sent) {
          get().navigate('resetCode');
        }

        return sent;
      },

      // Шаг 2: проверяем код, пароль не меняется; бэкенд выдаёт одноразовый reset_token.
      checkRecoveryCode: async (code = get().code) => {
        const res = await api('auth', {
          type: 'check_recovery_code',
          number: authNumber(get().loginLogin),
          cod: code,
          ...(get().authIntent === 'register' ? { intent: 'register' } : {}),
        });

        if (res?.st === true && res?.reset_token) {
          set({ errTextAuth: '', recoveryResetToken: res.reset_token });
          get().navigate('resetNewPwd');

          return true;
        }

        const message = res?.text || 'Код не подходит. Попробуйте ещё раз.';
        set({ errTextAuth: message });
        get().setActiveModalAlert(true, message, false);

        return false;
      },

      // Шаг 3: сохраняем новый пароль и входим в аккаунт.
      setRecoveryPwd: async () => {
        const data = {
          type: 'set_recovery_pwd',
          number: authNumber(get().loginLogin),
          reset_token: get().recoveryResetToken,
          pwd: get().pwdLogin,
          ...(get().authIntent === 'register' ? { intent: 'register' } : {}),
        };

        if (Cookies.get('isSpecialUser')) {
          data.isSpecialUser = true;
        }

        const res = await api('auth', data);

        if (res?.st !== true) {
          const message = res?.text || 'Не удалось сохранить пароль.';
          set({ errTextAuth: message });
          get().setActiveModalAlert(true, message, false);

          if (String(message).includes('Запросите код')) {
            set({ recoveryResetToken: '', code: '' });
            get().navigate(
              get().authIntent === 'register' ? 'create' : 'resetPWD'
            );
          }

          return false;
        }

        get().navigate('resetDone');

        set({
          errTextAuth: '',
          recoveryResetToken: '',
          token: res?.token,
          userName: get().setNameUser(res?.name),
          isAuth: 'auth',
        });

        if (typeof window !== 'undefined') {
          setLocalStorageItem('token', res?.token);
          Cookies.set('token', res?.token, { expires: 60 });
        }

        return true;
      },

      getYandexLinkAuth: async (city) => {
        const data = {
          type: 'getYaLinkAuth',
          city: city,
        };

        const json = await api('auth', data);
        const link = typeof json?.link === 'string' ? json.link.trim() : '';

        set({
          yandexAuthLink: link,
        });

        return link;
      },

      yandexAuthCheck: async (code) => {
        const isSpecialUser = Cookies.get('isSpecialUser');

        let data = {
          type: 'checkAuthYandex',
          code,
        };

        if (isSpecialUser) {
          data.isSpecialUser = true;
        }

        const json = await api('auth', data);

        if (json?.st === false) {
          get().setActiveModalAlert(true, json?.text, false);
        } else {
          if (json?.st === true) {
            set({
              token: json?.token,
              userName: get().setNameUser(json?.name),
              isAuth: 'auth',
            });

            if (typeof window !== 'undefined') {
              setLocalStorageItem('token', json?.token);
              Cookies.set('token', json?.token, { expires: 60 }); //expires 7 days
            }
          }
        }
      },

      // открытие/закрытие корзины на главное странице
      setActiveBasket: (active) => {
        if (!active) {
          set({ openBasket: active });
        } else {
          set({ openBasket: active });
        }
      },

      // определение инициалов из имени клиента при авторизации
      setNameUser: (name) => {
        let userName = '';

        if (name) {
          const nameSplit = name.split(' ');

          if (nameSplit.length === 0) {
            return name;
          }

          if (nameSplit.length === 1) {
            //userName = nameSplit[0][0].toUpperCase() + nameSplit[0][1].toUpperCase()
            userName = nameSplit[0].toUpperCase();
          }

          if (
            nameSplit.length > 1 &&
            nameSplit[0] != '' &&
            nameSplit[1] != ''
          ) {
            userName =
              nameSplit[0][0].toUpperCase() + nameSplit[1][0].toUpperCase();
          }
        }

        return userName;
      },
    }),
    shallow
  )
);

function promoResponseText(promo) {
  if (!promo || typeof promo !== 'object') return '';

  const direct = typeof promo.text === 'string' ? promo.text.trim() : '';
  if (direct) return direct;

  const byStatus =
    promo.status_promo === false
      ? promo.promo_text?.false
      : promo.promo_text?.true;

  return typeof byStatus === 'string' ? byStatus.trim() : '';
}

export const useCartStore = reuseHotStore(
  'cart',
  createWithEqualityFn(
    (set, get) => ({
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

      promoInfo: null,
      checkPromo: null,
      free_drive: 0,
      itemsPromo: [],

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

      openConfirmForm: false,
      dopListConfirm: [],

      DBClick: false,

      // проверка наличия в корзине роллов, пиццы или всего
      cart_is: 'all',

      promoName: '',

      ...createPaidOrderConfirmation({
        set,
        get,
        request: api,
        getToken: () => useHeaderStoreNew.getState().token,
        getCity: () => useCitiesStore.getState().thisCity,
        onConfirmed: async (pending, token, check) => {
          const stillCurrent = () =>
            useHeaderStoreNew.getState().token === token &&
            get().pendingPaidOrder === pending &&
            useCitiesStore.getState().thisCity === pending.city;
          if (!stillCurrent()) return;
          clearPendingSbpOrder();
          set({
            pendingSbpOrder: null,
            sbpPaymentState: 'succeeded',
            sbpPaymentUrl: null,
          });
          endPaymentFlow();
          const checkoutOrder = get().checkNewOrder?.order;
          const matchesOrder =
            Number(checkoutOrder?.order_id) === pending.orderId &&
            Number(checkoutOrder?.point_id) === pending.pointId;
          const ownsOpenCheckout = matchesOrder && get().openConfirmForm;
          set({ paidConfirmationNavigate: Boolean(ownsOpenCheckout) });
          const savedCart = getLocalStorageJson('setCart');
          const cartItems = get().items.length
            ? get().items
            : savedCart?.city?.link === pending.city
              ? savedCart.items
              : get().items;
          const matchingCheckout =
            pending.cartKey &&
            paidCartKey(cartItems) === pending.cartKey &&
            (!checkoutOrder || matchesOrder);
          if (matchingCheckout) get().clearCartData();
          if (ownsOpenCheckout)
            set({
              openConfirmForm: false,
              openPayForm: false,
              openModalBasket: false,
            });
          void useProfileStore
            .getState()
            .getOrderList('zakazy', pending.city, token, { force: true });
          void useProfileStore
            .getState()
            .getCountPromos_Orders(pending.city, { force: true });
          // Повторный возврат/новая вкладка не доказывают новую покупку для аналитики.
          if (pending.trackPurchase === false) return;
          // После перезагрузки состав заново читается с сервера, а не из хранилища браузера.
          let details = check;
          if (!details?.order) {
            try {
              const response = await api('zakazy', {
                type: 'get_order',
                city_id: pending.city,
                user_id: token,
                point_id: pending.pointId,
                order_id: pending.orderId,
              });
              if (response?.order)
                details = {
                  order: { ...response.order, order_id: pending.orderId },
                  items: response.order_items || response.items_order || [],
                };
            } catch {}
          }
          if (!stillCurrent()) return;
          const analyticsKey = `jaco_confirmed_purchase_${pending.pointId}_${pending.orderId}`;
          if (!getSessionStorageItem(analyticsKey) && details?.order) {
            setSessionStorageItem(analyticsKey, '1');
            if (pending.method === 'online')
              void useProfileStore
                .getState()
                .saveUserActions(
                  'true_pay_online_order',
                  '',
                  details.order.sum_order
                )
                .catch(() => {});
            const typeOrder =
              Number(details.order.type_order_ ?? details.order.type_order) ===
              2
                ? 'pic'
                : 'dev';
            const params = {
              city: pending.city === 'samara' ? 'Самара' : 'Тольятти',
              type_pay: pending.method === 'sbp' ? 'СБП' : 'Картой на сайте',
              typeOrder: typeOrder === 'pic' ? 'Самовывоз' : 'Доставка',
            };
            try {
              reachGoal('pay_order', params);
              reachGoal(`pay_order_${typeOrder}_${pending.method}`, params);
              trackPurchase(
                buildPurchasePayload({
                  order: {
                    ...details.order,
                    point_id: pending.pointId,
                    order_id: pending.orderId,
                    recommendationExperiment: pending.recommendationExperiment,
                  },
                  items: (details.items || []).map((item) => ({
                    id: item.item_id ?? item.id,
                    name: item.name,
                    price: item.price,
                    category: item.cat_name,
                    quantity: item.count,
                  })),
                  goalParams: params,
                })
              );
              if (typeof window?.tgp === 'function')
                window.tgp('event', 'HbWMUPHc-UVXQB2SU');
            } catch {
              /* Аналитика не влияет на подтверждение заказа. */
            }
          }
        },
      }),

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
      cardPreflightRetry: null,
      cardPreflightHosted: null,
      cardHostedUrl: null,
      cardPreflightMessage: '',
      cardEmbeddedContext: null,
      cardHostedContext: null,
      // Защита относится к открытой попытке, а не ко всем заказам аккаунта.
      cardCheckoutAttemptActive: false,
      orderCreationInFlight: null,

      resetCardPreflight: () =>
        set({
          DBClick: false,
          cardFormAttempt: null,
          cardPreflightState: 'idle',
          cardScriptFailures: 0,
          cardCheckoutAttemptActive: false,
          cardPreflightRetry: null,
          cardPreflightHosted: null,
          cardHostedUrl: null,
          cardPreflightMessage: '',
        }),

      startHostedCardRedirect: () => {
        const url = hostedCardConfirmationUrl(get().cardHostedUrl);
        const token = useHeaderStoreNew.getState().token;
        const request = readCardCheckoutRequest(token);
        const context = get().cardHostedContext;
        if (
          !url ||
          !request?.reference ||
          request.confirmation !== 'redirect' ||
          request.city !== useCitiesStore.getState().thisCity ||
          context?.owner !== request.owner ||
          context.pointId !== request.reference.pointId ||
          context.orderId !== request.reference.orderId ||
          context.url !== url
        )
          return false;
        try {
          trackPaymentClientEvent(
            'payment_redirect_started',
            {
              payment_action: 'widget',
              payment_method: 'online',
              payment_confirmation: 'redirect',
              point_id: context.pointId,
              order_id: context.orderId,
              outcome: 'pending',
            },
            { beacon: true }
          );
          window.location.assign(url);
          return true;
        } catch {
          return false;
        }
      },

      show_checkFreeDrive: false,

      openMailForm: false,
      continueCheckoutAfterEmail: false,

      openDopsForm: false,

      // timestamp последнего обновления корзины
      cartUpdatedAt: 0,

      cancelCardPayment: () => {
        clearInterval(get().cardRenderTimer);
        const checkout = get().global_checkout;
        set({
          cardPaymentRevision: get().cardPaymentRevision + 1,
          cardPaymentState: 'idle',
          cardRenderTimer: null,
          retryCardPayment: null,
          cardHostedFallback: null,
          global_checkout: null,
        });
        try {
          checkout?.destroy();
        } catch {}
      },

      // Встроенная форма не открылась: закрываем эту попытку, как при закрытии формы,
      // и создаём новый заказ с оплатой на странице ЮKassa.
      payCardOnHostedPage: async () => {
        const reason = get().cardHostedFallback;
        if (
          !reason ||
          get().cardPaymentState !== 'error' ||
          get().paidConfirmationState !== 'idle' ||
          get().DBClick === true
        )
          return 'nothing';
        const formAttempt = get().cardFormAttempt;
        get().cancelCardPayment();
        set({ cardCheckoutAttemptActive: false });
        const result = await get().createOrder(
          useHeaderStoreNew.getState().token,
          useCitiesStore.getState().thisCity,
          undefined,
          { confirmation: 'redirect', formFailure: reason, formAttempt }
        );
        if (result === 'wait_payment' && get().cardPreflightState === 'hosted')
          get().startHostedCardRedirect();
        // Заказ не создан и показывать нечего — возвращаем клиента к оформлению.
        else if (
          get().cardPreflightState === 'idle' &&
          get().cardPaymentState === 'idle' &&
          !get().checkNewOrder
        )
          get().setConfirmForm(false);
        return result;
      },

      // очистить только данные оформления (чтобы не заказать на старый адрес)
      // товары НЕ трогаем
      clearCheckoutData: (opts = { touch: true }) => {
        clearCheckoutId();
        get().cancelCardPayment();
        get().resetCardPreflight();
        set({
          cartMapRevision: get().cartMapRevision + 1,
          orderAddr: null,
          orderPic: 0,
          point_id: null,

          dateTimeOrder: null,
          typePay: null,

          comment: '',
          sdacha: '',
          summDiv: 0,

          free_drive: 0,

          openPayForm: false,
          openConfirmForm: false,
        });

        if (get().global_checkout !== null) {
          try {
            get().global_checkout.destroy();
          } catch (e) {}
          set({ global_checkout: null });
        }

        // фиксируем обновление корзины (важно: тут touch:true)
        get().setCartLocalStorage({ touch: opts.touch });
      },

      // открытие/закрытие формы для добавления допов в заказ если в корзине есть роллы и нет соевого или имбиря или вассаби
      setDopsForm: (active) => {
        const wasOpen = get().openDopsForm;
        set({ openDopsForm: active });
        if (active && !wasOpen) {
          reachGoal('cart_modal_add_sauces');
        }
      },

      // открытие/закрытие формы указание эл почты клиента
      setMailForm: (active) => {
        set({ openMailForm: active });
      },

      // продолжить оформление после успешного сохранения email
      setContinueCheckoutAfterEmail: (active) => {
        set({ continueCheckoutAfterEmail: active });
      },

      getCartRecommendations: async (
        city,
        limit = getRecommendationLimit()
      ) => {
        const cart = getCartJsonForRecommendations();
        const mode = getCartRecommendationMode();
        if (mode === 'off' || !cart.length)
          return getEmptyRecommendationsResponse();

        const pointId = selectRecommendationPointId(get());
        const currentCity = useCitiesStore.getState().thisCity;
        const visit = mode === 'experiment' ? getVisitIds() : null;
        // Исключаем только блюда и допы, которые уже были в корзине при открытии ленты.
        const extraIds = get()
          .dopListCart.map(getExtraItemId)
          .filter((id) => Number.isSafeInteger(id) && id > 0);
        const excludedIds = new Set([
          ...cart.map((item) => item.item_id),
          ...extraIds,
        ]);
        const response = await fetchRecommendations({
          city,
          surface: 'cart_upsell',
          limit,
          cart,
          cartExperimentRequest: visit && {
            cart_experiment: CART_RECOMMENDATION_EXPERIMENT,
            ...visit,
            excluded_item_ids: JSON.stringify([...excludedIds]),
          },
        });
        if (
          pointId !== selectRecommendationPointId(get()) ||
          currentCity !== useCitiesStore.getState().thisCity ||
          mode !== getCartRecommendationMode() ||
          (visit && visit.vid !== getVisitIds().vid)
        ) {
          return getEmptyRecommendationsResponse();
        }
        const { recommendations, rec_uuid } = normalizeRecommendationsResponse(
          response,
          'cart_upsell'
        );
        const assignment = response?.cart_experiment;
        const slotItemId = getExtraItemId(
          recommendations[assignment?.position - 1]
        );
        const eligible =
          visit?.vid &&
          rec_uuid &&
          assignment?.experiment === CART_RECOMMENDATION_EXPERIMENT &&
          ['control', 'treatment'].includes(assignment.variant) &&
          Number.isInteger(assignment.position) &&
          slotItemId > 0;
        const issued = eligible
          ? recommendations.map((item, index) => ({
              ...item,
              issued_position: index + 1,
            }))
          : recommendations;
        return {
          recommendations: issued.filter(
            (item) => !excludedIds.has(getExtraItemId(item))
          ),
          rec_uuid,
          ...(eligible && {
            cart_experiment: {
              experiment: CART_RECOMMENDATION_EXPERIMENT,
              variant: assignment.variant,
              position: assignment.position,
              item_id: slotItemId,
            },
          }),
        };
      },

      // открытие/закрытие формы подтверждения заказа
      setConfirmForm: (active) => {
        const promoName = Cookies.get('promo_name');

        const dopListConfirm = get().dopListCart?.filter((it) => it.count);

        if (active === false) {
          get().cancelCardPayment();
          get().resetCardPreflight();
          const paymentFlowId = getPaymentFlowId({ create: false });
          if (paymentFlowId) {
            trackPaymentClientEvent('payment_form_closed', {
              payment_flow_id: paymentFlowId,
              payment_action: 'widget',
              payment_method: String(get().typePay?.id || ''),
              point_id:
                get().checkNewOrder?.order?.point_id ??
                get().orderAddr?.point_id,
              order_id: get().checkNewOrder?.order?.order_id,
              outcome: 'cancelled',
              reason: 'user_closed',
            });
            endPaymentFlow();
          }

          if (get().global_checkout !== null) {
            get().global_checkout.destroy();

            set({
              global_checkout: null,
            });
          }
        }

        set({
          openConfirmForm: active,
          promoName,
          dopListConfirm,
        });
      },

      // открытие/закрытие формы оплаты онлайн
      setPayForm: (active) => {
        if (active === false) {
          get().cancelCardPayment();
          const paymentFlowId = getPaymentFlowId({ create: false });
          if (paymentFlowId) {
            trackPaymentClientEvent('payment_form_closed', {
              payment_flow_id: paymentFlowId,
              payment_action: 'widget',
              payment_method: String(get().typePay?.id || ''),
              point_id:
                get().checkNewOrder?.order?.point_id ??
                get().orderAddr?.point_id,
              order_id: get().checkNewOrder?.order?.order_id,
              outcome: 'cancelled',
              reason: 'user_closed',
            });
            endPaymentFlow();
          }
        }
        set({ openPayForm: active });
      },

      clearDataSdacha: (sdacha) => {
        sdacha = sdacha + '';

        let numbers = sdacha.replace(/[^0-9]/gi, '');
        numbers = parseInt(numbers.replaceAll(',', ''));

        return numbers;
      },

      // установить размер сдачи при оплате наличными курьеру
      setSdacha: (sdacha) => {
        let val = sdacha.target.value.replace(/^0+/, '');

        //let numbers = val.replace(/[^0-9]/gi, '');
        //numbers = parseInt(numbers.replaceAll(',', ''));

        set({
          sdacha: val,
        });

        get().setCartLocalStorage();
      },

      // установить стоимость доставки
      setSummDiv: (summDiv) => {
        set({ summDiv });

        get().setCartLocalStorage();
      },

      // установить тип заказа Доставка/Самовывоз
      setTypeOrder: (typeOrder) => {
        set({ typeOrder: typeOrder ? 'pic' : 'dev' });

        const cart = getLocalStorageJson('setCart');

        if (typeOrder) {
          get().setTypePay({ id: 'cash', name: 'В кафе' });
          get().setSummDiv(0);
          // get().setSdacha(0);
          // get().changeComment('');
        } else {
          if (cart?.typePay?.name === 'В кафе') {
            get().setTypePay(null);
          }

          get().setSummDiv(get().orderAddr?.sum_div ?? 0);
        }

        get().setCartLocalStorage();
      },

      // Восстановление корзины по каталогу города из текущего маршрута.
      getCartLocalStorage: () => {
        const cart = getLocalStorageJson('setCart');
        const allItems = get().allItems;
        if (!cart || !Array.isArray(allItems) || allItems.length === 0) return;

        const cityLink =
          useCitiesStore.getState().thisCity ||
          getLocalStorageJson('setCity')?.link;
        if (!cityLink) return;

        const changedCity = cityLink !== cart?.city?.link;
        const reconciled = reconcileCartItems(cart.items, allItems);
        const updatedAt = Number(cart?.updatedAt || 0);
        const expired =
          !updatedAt || Date.now() - updatedAt > 3 * 24 * 60 * 60 * 1000;

        set({
          items: reconciled.items,
          itemsCount: reconciled.itemsCount,
          allPriceWithoutPromo: reconciled.total,
          cartUpdatedAt: updatedAt || 0,
          ...(changedCity
            ? {
                promoInfo: null,
                checkPromo: null,
                itemsWithPromo: [],
                itemsPromo: [],
                allPrice: 0,
                addrList: [],
                pointList: [],
              }
            : {}),
        });

        get().getItems();
        get().check_need_dops();

        if (changedCity || expired) {
          get().clearCheckoutData({ touch: changedCity });
          set({ typeOrder: 'dev' });
          get().setCartLocalStorage({ touch: changedCity });
        } else {
          set({
            orderAddr: cart.orderAddr ?? null,
            orderPic: cart.orderPic ?? 0,
            comment: cart.comment ?? '',
            typePay: cart.typePay ?? null,
            sdacha: cart.sdacha ?? '',
            typeOrder: cart.typeOrder ?? 'dev',
            dateTimeOrder: cart.dateTimeOrder ?? null,
            summDiv: cart.summDiv ?? 0,
            free_drive: cart.orderAddr?.free_drive ?? 0,
          });
          get().setCartLocalStorage({ touch: false });
        }

        if (changedCity && reconciled.removed.length) {
          const names = reconciled.removed.map(
            (item) => item?.name || `Товар №${item?.item_id ?? item?.id}`
          );
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              `В меню выбранного города нет: ${names.join(', ')}. Эти товары удалены из корзины.`,
              false
            );
        }

        const promoName = Cookies.get('promo_name');
        if (promoName) {
          void get()
            .getInfoPromo(promoName, cityLink)
            .catch(() => {
              get().promoCheck();
            });
        } else {
          get().promoCheck();
        }
      },

      applyCityCatalog: (catalog) => {
        clearCheckoutId();
        get().cancelCardPayment();
        get().resetCardPreflight();
        set({ cartMapRevision: get().cartMapRevision + 1 });
        const saved = getLocalStorageJson('setCart');
        const sourceItems = get().items.length ? get().items : saved?.items;
        const reconciled = reconcileCartItems(sourceItems, catalog.all_items);

        const cityExtras = getCityExtras(catalog.all_items);
        set({
          cityExtras,
          ...getCartDisplayRows({
            allItems: catalog.all_items,
            cityExtras,
            needDops: catalog.need_dop,
            items: reconciled.items,
          }),
          items: reconciled.items,
          itemsCount: reconciled.itemsCount,
          allPriceWithoutPromo: reconciled.total,
          allPrice: 0,
          allItems: catalog.all_items,
          freeItems: catalog.free_items ?? [],
          needDops: catalog.need_dop ?? {},
          promoInfo: null,
          checkPromo: null,
          itemsWithPromo: [],
          itemsPromo: [],
          orderAddr: null,
          orderPic: 0,
          point_id: null,
          dateTimeOrder: null,
          typePay: null,
          typeOrder: 'dev',
          comment: '',
          sdacha: '',
          summDiv: 0,
          free_drive: 0,
          addrList: [],
          pointList: [],
          openPayForm: false,
          openConfirmForm: false,
          openMenuCart: false,
          global_checkout: null,
          checkNewOrder: null,
        });

        get().getItems();
        get().setDataPromoBasket();
        get().check_need_dops();
        get().setCartLocalStorage();
        return reconciled.removed;
      },

      // сохранить заполненные/выбранные данные корзины в localStorage
      setCartLocalStorage: (opts = { touch: true }) => {
        if (typeof window === 'undefined') return;

        const cityState = useCitiesStore.getState();
        const city =
          cityState.thisCityList.find(
            (item) => item?.link === cityState.thisCity
          ) || getLocalStorageJson('setCity');

        // прошлый updatedAt (чтобы при touch:false не обновлять корзину)
        let prevUpdatedAt = get().cartUpdatedAt || 0;

        if (!prevUpdatedAt) {
          try {
            const prev = getLocalStorageJson('setCart');
            prevUpdatedAt = Number(prev?.updatedAt || 0);
          } catch (e) {}
        }

        const updatedAt = opts?.touch
          ? Date.now()
          : prevUpdatedAt || Date.now();

        set({ cartUpdatedAt: updatedAt });

        const data = {
          updatedAt,
          city,
          items: get().items,
          sdacha: get().sdacha,
          summDiv: get().summDiv,
          comment: get().comment,
          typePay: get().typePay,
          orderPic: get().orderPic,
          orderAddr: get().orderAddr,
          typeOrder: get().typeOrder,
          dateTimeOrder: get().dateTimeOrder,
        };

        setLocalStorageItem('setCart', JSON.stringify(data));
      },

      // комментарий по заказу при доставке товара
      changeComment: (event) => {
        if (event === '') {
          set({ comment: event });
        } else {
          const comment = event?.target?.value ?? event;

          const len = comment.split(/\r?\n|\r|\n/g);

          if (len.length > 2) {
            return;
          }

          if (comment.length > 80) {
            return;
          }

          set({ comment });
        }

        get().setCartLocalStorage();
      },

      // получения информации о промике из БД
      getInfoPromo: async (promoName, city) => {
        if (promoName?.length == 0) {
          set({
            promoInfo: null,
            checkPromo: null,
          });

          removeSessionStorageItem('promo_name');
          Cookies.remove('promo_name');

          const res = get().promoCheck();

          setTimeout(() => {
            get().setDataPromoBasket();
          }, 100);

          setTimeout(() => {
            get().setDataPromoBasket();
          }, 100);

          useProfileStore.getState().saveUserActions('remove_promo', '');

          return {
            st: false,
            text: '',
          };
        } else {
          const data = {
            type: 'get_promo',
            city_id: city,
            promo_name: promoName,
          };

          const json = await api('cart', data);
          useProfileStore.getState().saveUserActions('check_promo', promoName);

          if (
            !json ||
            typeof json !== 'object' ||
            json.transport_error ||
            json.st === false
          ) {
            const errorRes = {
              st: false,
              text:
                promoResponseText(json) ||
                'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.',
            };
            const currentPromo = get().promoInfo;

            if (
              currentPromo?.limits &&
              Cookies.get('promo_name') === promoName
            ) {
              const res = get().promoCheck();
              set({ checkPromo: res });
              return res;
            }

            set({ checkPromo: errorRes });
            return errorRes;
          }

          const promoInfo = { ...json, text: promoResponseText(json) };

          set({
            promoInfo,
            allPrice: 0,
            allPriceWithoutPromo: null,
          });

          const res = get().promoCheck();

          const shouldPersistPromoName =
            Boolean(json) && json?.status_promo !== false;

          if (res?.st || shouldPersistPromoName) {
            setSessionStorageItem('promo_name', promoName);
            Cookies.set('promo_name', promoName, { expires: 1 });
          } else {
            removeSessionStorageItem('promo_name');
            Cookies.remove('promo_name');
          }

          setTimeout(() => {
            get().setDataPromoBasket();
          }, 100);

          set({
            checkPromo: res,
          });

          return res;
        }
      },

      // установить способо оплаты заказа
      setTypePay: (typePay) => {
        set({ typePay });

        get().setCartLocalStorage();
      },

      // установить дату и время заказа
      setDataTimeOrder: (dateTimeOrder) => {
        set({ dateTimeOrder });

        get().setCartLocalStorage();
        get().promoCheck();
      },

      // выбрать адрес доставки
      setAddrDiv: (orderAddr) => {
        set({ orderAddr });

        get().setCartLocalStorage();
      },

      // выбрать точку
      setPoint: (orderPic) => {
        set({ orderPic });

        get().setCartLocalStorage();
      },

      // все товары которые есть на сайте
      setAllItems: (allItems) => {
        const cityExtras = getCityExtras(allItems);
        set({
          allItems,
          cityExtras,
          ...getCartDisplayRows({ ...get(), allItems, cityExtras }),
        });
      },

      getNewPriceItems: async (city) => {
        const catalogRevision = get().cartMapRevision;
        const requestedCity = useCitiesStore.getState().thisCity;
        let data = {
          type: 'get_page_info',
          city_id: city,
          page: 'zakazy',
        };

        let json = await api('zakazy', data);
        if (
          !Array.isArray(json?.all_items) ||
          get().cartMapRevision !== catalogRevision ||
          useCitiesStore.getState().thisCity !== requestedCity
        )
          return;

        const allItems = json.all_items;
        const cityExtras = getCityExtras(allItems);
        const reconciled = reconcileCartItems(get().items, allItems);
        set({
          allItems,
          cityExtras,
          items: reconciled.items,
          itemsCount: reconciled.itemsCount,
          allPriceWithoutPromo: reconciled.total,
          ...getCartDisplayRows({
            ...get(),
            allItems,
            cityExtras,
            items: reconciled.items,
          }),
        });

        if (Cookies.get('promo_name') && Cookies.get('promo_name').length > 0) {
          get().getInfoPromo(Cookies.get('promo_name'), city);
        } else {
          get().promoCheck();
        }

        //get().getItems();
      },

      // все товары которые есть на сайте
      setFreeItems: (freeItems) => {
        set({ freeItems });
      },

      // изменение цен при оформлении заказа в зависимости от выбранного города
      changeAllItems: () => {
        let items = get().items;
        const allItems = get().allItems;
        const promoInfo = get().promoInfo;

        items = items.map((item) => {
          allItems.map((it) => {
            if (item.item_id === it.id) {
              item.one_price = it.price;
              return item;
            }
          });
          return item;
        });

        const allPriceWithoutPromo = items.reduce(
          (all, it) => all + it.count * it.one_price,
          0
        );

        set({ items, allPriceWithoutPromo });

        if (promoInfo) {
          if (
            Cookies.get('promo_name') &&
            Cookies.get('promo_name').length > 0
          ) {
            const city = useCitiesStore.getState().thisCity;

            get().getInfoPromo(Cookies.get('promo_name'), city);
          } else {
            get().promoCheck();
          }
          // get().promoCheck();
        } else {
          get().getItems();
        }
      },

      // открытие/закрытие карты с выбором точек в Корзине мобильной версии
      setActiveCartMap: (active) => {
        set({ openMapPoints: active });
      },

      // открытие/закрытие меню Корзины c выбором даты/времени доставки в мобильной версии
      setActiveDataTimePicker: (active) => {
        set({ openDataTimePicker: active });
      },

      loadPointList: async () => {
        const city = useCitiesStore.getState().thisCity || '';
        const requestId = get().pointListRequestId + 1;
        set({
          pointListRequestId: requestId,
          pointListLoadState: 'loading',
          pointList:
            get().pointListCity === city && Array.isArray(get().pointList)
              ? get().pointList
              : [],
          pointListCity: city,
        });
        let json;
        try {
          json = await api('cart', { type: 'get_point_list', city_id: city });
        } catch {
          json = null;
        }
        if (
          get().pointListRequestId !== requestId ||
          (useCitiesStore.getState().thisCity || '') !== city
        )
          return false;
        if (json?.st === false || !Array.isArray(json?.points)) {
          set({ pointListLoadState: 'error' });
          showCheckoutApiError(
            json,
            'Не удалось загрузить список кафе. Проверьте интернет и попробуйте ещё раз.'
          );
          return false;
        }
        set({
          pointList: json.points,
          pointListCity: city,
          pointListLoadState: 'ready',
        });
        return true;
      },

      // Подменю оплаты и времени не требуют повторной загрузки списка кафе.
      setActiveMenuCart: async (active, nameList) => {
        set({ openMenuCart: active, nameList });
        if (active && nameList === 'point') await get().loadPointList();
        if (!active) set({ pointListRequestId: get().pointListRequestId + 1 });
      },

      // Ответ запроса обновляет данные, но не открывает уже закрытое окно.
      setActiveModalBasket: async (active) => {
        set({ openModalBasket: active });
        if (active) await get().loadPointList();
        else set({ pointListRequestId: get().pointListRequestId + 1 });
      },

      // получение дат заказа в оформлении заказа
      getDataPred: async () => {
        const data = {
          type: 'get_date_pred',
        };

        let json = await api('cart', data);

        if (!Array.isArray(json)) {
          showCheckoutApiError(
            json,
            'Не удалось загрузить даты заказа. Проверьте интернет и попробуйте еще раз.'
          );
          set({ datePreOrder: [] });
          return;
        }

        json = json.map((date) => {
          if (date.text !== 'Сегодня' && date.text !== 'Завтра') {
            return {
              ...date,
              text: dayjs(date.text)
                .locale('ru')
                .format('DD MMM')
                .replace('.', ''),
            };
          }
          return date;
        });

        set({ datePreOrder: json });
      },

      // получение времени заказа в оформлении заказа
      getTimesPred: (point_id, date, typeOrder, cart) => {
        const pointId = point_id ?? get().point_id;
        const type_order = get().typeOrder == 'pic' ? 1 : 0;
        const cartJson = JSON.stringify(
          (get().items ?? []).map((item) => ({
            id: item?.id ?? item?.item_id,
            item_id: item?.id ?? item?.item_id,
            count: item.count,
          }))
        );

        const today = dayjs().format('YYYY-MM-DD');
        const setDate = date ?? today;
        const key = [pointId, setDate, type_order, cartJson].join('|');

        // Такой же запрос ещё выполняется — второй не отправляем.
        if (timesPredPending?.key === key) return timesPredPending.promise;

        timesPredRequestId += 1;
        const requestId = timesPredRequestId;
        // Ответ применяем, только пока после этого запроса не начали новый.
        const isCurrent = () => timesPredRequestId === requestId;

        const loadTimes = async (day) => {
          const data = {
            type: 'get_times_pred',
            date: day,
            point_id: pointId,
            type_order,
            cart: cartJson,
          };

          let json = await api('cart', data);

          // Отказ бэкенда — обычно разовый сбой его связи с сервисом очереди,
          // поэтому один раз повторяем. Сетевые сбои повторяет сам api().
          if (!Array.isArray(json) && !json?.transport_error && isCurrent()) {
            json = await api('cart', data);
          }

          return json;
        };

        const reject = (json, values = {}) => {
          showCheckoutApiError(
            json,
            json?.st === false
              ? 'Не удалось загрузить время заказа.'
              : 'Не удалось загрузить время заказа. Проверьте интернет и попробуйте еще раз.'
          );
          set({ timePreOrder: [], ...values });
        };

        const withoutNearest = (times) =>
          times.filter((time) => time.name !== 'В ближайшее время');

        const run = async () => {
          let json = await loadTimes(setDate);

          if (!isCurrent()) return;

          if (!Array.isArray(json)) {
            reject(json);
            return;
          }

          json = withoutNearest(json);

          if (setDate !== today || json.length > 0) {
            set({ timePreOrder: json, point_id: pointId });
            return;
          }

          // На сегодня слотов нет: показываем завтрашние и убираем «Сегодня» из дат.
          const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');

          json = await loadTimes(tomorrow);

          if (!isCurrent()) return;

          if (!Array.isArray(json)) {
            reject(json, { point_id: pointId });
            return;
          }

          let datePreOrder = get().datePreOrder;
          datePreOrder = Array.isArray(datePreOrder)
            ? datePreOrder.filter((day) => day.text !== 'Сегодня')
            : [];

          set({
            timePreOrder: withoutNearest(json),
            point_id: pointId,
            datePreOrder,
          });
        };

        const promise = run().finally(() => {
          if (timesPredPending?.promise === promise) timesPredPending = null;
        });

        timesPredPending = { key, promise };

        return promise;
      },

      // получение адресов доставки в оформлении заказа
      getMySavedAddr: async (city_id, address) => {
        if (typeof window !== 'undefined') {
          //const token1 = localStorage.getItem('token');

          const token1 = useHeaderStoreNew.getState().token;

          if (token1 && token1?.length > 0) {
            const data = {
              type: 'get_my_saved_addr',
              city_id: city_id,
              token: token1,
            };

            const json = await api('cart', data);

            if (json && json?.length > 0) {
              if (address) {
                const findAddr = json?.find(
                  (addr) =>
                    addr.street === address.street && addr.home === address.home
                );

                if (findAddr) {
                  set({ orderAddr: findAddr, summDiv: findAddr.sum_div ?? 0 });

                  if (findAddr?.free_drive) {
                    set({ free_drive: findAddr.free_drive });
                  }
                }
              }

              set({ addrList: json ?? [] });

              get().setCartLocalStorage({ touch: false });
            }
          }
        }
      },

      check_pay_sbp: async (order_id, point_id) => {
        const data = { order_id, point_id };

        const json = await api('cart', data);

        return json;
      },

      restorePendingSbpOrder: (city) => {
        const pending = getPendingSbpOrder();
        set({ pendingSbpOrder: pending });
        return pending;
      },

      // Старый интерфейс фронта сохранён; подтверждение использует общий серверный метод.
      checkSbpPaymentStatus: async (token, onSuccess) => {
        const sbp = get().pendingSbpOrder || getPendingSbpOrder();
        if (!get().pendingPaidOrder && sbp)
          get().registerPaidOrder({ ...sbp, method: 'sbp' }, token);
        if (!get().pendingPaidOrder || !token) return 'missing';
        const wasConfirmed = get().paidConfirmationState === 'confirmed';
        const status = await get().checkPaidOrder();
        if (status === 'confirmed' && !wasConfirmed) onSuccess?.();
        if (status === 'canceled')
          set({ sbpPaymentState: 'canceled', sbpPaymentUrl: null });
        return status === 'confirmed' ? 'succeeded' : status;
      },

      startSbpRedirect: (confirmationUrl) => {
        const url = sbpConfirmationUrl(confirmationUrl || get().sbpPaymentUrl);
        if (!url || typeof window === 'undefined') {
          set({ sbpPaymentState: 'error' });
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'ЮKassa не вернула ссылку на оплату СБП. Для новой попытки оформите заказ заново.',
              false
            );
          return 'error';
        }

        try {
          set({ sbpPaymentState: 'pending' });
          const sbpOrder = get().pendingSbpOrder || get().pendingPaidOrder;
          trackPaymentClientEvent(
            'payment_redirect_started',
            {
              payment_action: 'widget',
              payment_method: 'sbp',
              payment_confirmation: 'redirect',
              point_id: sbpOrder?.pointId,
              order_id: sbpOrder?.orderId,
              outcome: 'pending',
            },
            { beacon: true }
          );
          window.location.assign(url);
          return 'pending';
        } catch {
          set({ sbpPaymentState: 'error' });
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось открыть страницу оплаты СБП. Для новой попытки оформите заказ заново.',
              false
            );
          return 'error';
        }
      },

      // Повтор открывает форму уже созданного платежа и не создаёт новый заказ.
      showCardPayment: async (
        confirmationToken,
        paymentEventBase,
        funcClose
      ) => {
        get().cancelCardPayment();
        const revision = get().cardPaymentRevision + 1;
        const current = () => get().cardPaymentRevision === revision;
        // Первый показ формы заказа — 1, каждый повтор для того же заказа — на единицу больше.
        const formKey = `${paymentEventBase?.point_id ?? ''}_${paymentEventBase?.order_id ?? ''}`;
        const formAttempt =
          get().cardFormAttempt?.key === formKey
            ? get().cardFormAttempt.count + 1
            : 1;
        set({
          cardFormAttempt: {
            key: formKey,
            count: formAttempt,
            point_id: paymentEventBase?.point_id,
            order_id: paymentEventBase?.order_id,
          },
          cardPaymentRevision: revision,
          cardPaymentState: 'loading',
          cardHostedFallback: null,
          global_checkout: null,
          cardRenderTimer: null,
          retryCardPayment: () =>
            get().showCardPayment(
              confirmationToken,
              paymentEventBase,
              funcClose
            ),
        });
        const track = (name, values) =>
          trackPaymentClientEvent(name, {
            ...paymentEventBase,
            payment_action: 'widget',
            widget_attempt: formAttempt,
            ...values,
          });
        const fail = (name, reason, text, details = {}) => {
          if (
            !current() ||
            get().cardPaymentState === 'error' ||
            ['complete', 'confirming'].includes(get().cardPaymentState)
          )
            return;
          clearInterval(get().cardRenderTimer);
          // Отказ банка и ошибки самого платежа страницей ЮKassa не обойти —
          // её предлагаем, только когда форма не загрузилась.
          const formNotLoaded =
            name === 'widget_script_failed' ||
            name === 'widget_render_timeout' ||
            name === 'widget_render_failed' ||
            reason === 'constructor_error';
          set({
            cardPaymentState: 'error',
            cardRenderTimer: null,
            cardHostedFallback: formNotLoaded ? reason : null,
          });
          track(name, { ...details, outcome: 'error', reason });
          useHeaderStoreNew.getState().setActiveModalAlert(true, text, false);
        };
        const scriptStartedAt = Date.now();
        let scriptFailure = 'script_error';
        track('widget_script_started', {
          ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
          outcome: 'pending',
        });
        const Widget = await ensureYooMoneyCheckoutWidget(
          CARD_SCRIPT_TIMEOUT_MS,
          (reason) => {
            scriptFailure = reason;
          }
        );
        if (!current()) return;
        if (!Widget || !confirmationToken) {
          fail(
            'widget_script_failed',
            scriptFailure,
            'Не удалось загрузить форму оплаты. Проверьте интернет и попробуйте снова.',
            {
              ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
              duration_ms: Date.now() - scriptStartedAt,
              has_payment_session: Boolean(confirmationToken),
            }
          );
          return;
        }
        track('widget_script_loaded', {
          ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
          duration_ms: Date.now() - scriptStartedAt,
          outcome: 'success',
        });
        let checkout;
        try {
          checkout = new Widget({
            confirmation_token: confirmationToken,
            error_callback: (error) =>
              fail(
                'widget_error',
                'widget_callback',
                getPaymentWidgetErrorText(error),
                {
                  provider_error_code: getPaymentWidgetErrorCode(error),
                }
              ),
          });
        } catch (error) {
          fail(
            'widget_error',
            'constructor_error',
            'Не удалось открыть форму оплаты. Попробуйте снова.',
            {
              provider_error_code: getPaymentWidgetErrorCode(error),
            }
          );
          return;
        }
        if (get().cardPaymentState === 'error') {
          checkout.destroy();
          return;
        }
        set({ global_checkout: checkout });
        track('widget_constructed', { outcome: 'success' });
        checkout.on('success', () => {
          if (!current()) return;
          clearInterval(get().cardRenderTimer);
          set({
            cardPaymentState: 'confirming',
            retryCardPayment: null,
            cardRenderTimer: null,
            cardEmbeddedContext: null,
          });
          track('widget_success', { outcome: 'success' });
          try {
            checkout.destroy();
          } catch {}
          set({ global_checkout: null });
          void get().startPaidConfirmation();
        });
        checkout.on('fail', (error) => {
          fail(
            'widget_fail',
            'widget_callback',
            getPaymentWidgetErrorText(error),
            {
              provider_error_code: getPaymentWidgetErrorCode(error),
            }
          );
        });
        let tries = 0;
        const timer = setInterval(() => {
          if (!current()) {
            clearInterval(timer);
            return;
          }
          tries += 1;
          const targetId = document.getElementById('payment-form-confirm')
            ? 'payment-form-confirm'
            : 'payment-form';
          if (!document.getElementById(targetId)) {
            if (tries >= 20) {
              clearInterval(timer);
              set({ cardRenderTimer: null });
              fail(
                'widget_render_timeout',
                'widget_timeout',
                'Не удалось загрузить форму оплаты. Попробуйте снова.'
              );
            }
            return;
          }
          clearInterval(timer);
          set({ cardRenderTimer: null });
          track('widget_render_started', {
            widget_target: targetId,
            outcome: 'pending',
          });
          const renderDeadline = setTimeout(() => {
            if (!current()) return;
            set({ cardRenderTimer: null });
            fail(
              'widget_render_timeout',
              'widget_timeout',
              'Не удалось загрузить форму оплаты. Попробуйте снова.'
            );
          }, 12000);
          set({ cardRenderTimer: renderDeadline });
          Promise.resolve()
            .then(() => checkout.render(targetId))
            .then(() => {
              if (
                !current() ||
                get().cardPaymentState === 'error' ||
                ['complete', 'confirming'].includes(get().cardPaymentState)
              )
                return;
              set({ cardPaymentState: 'ready' });
              track('widget_rendered', {
                widget_target: targetId,
                outcome: 'success',
              });
            })
            .catch(() =>
              fail(
                'widget_render_failed',
                'widget_callback',
                'Не удалось загрузить форму оплаты. Проверьте интернет и попробуйте снова.'
              )
            )
            .finally(() => {
              clearTimeout(renderDeadline);
              if (current()) set({ cardRenderTimer: null });
            });
        }, 300);
        set({ cardRenderTimer: timer });
      },

      // создание заказа
      createOrder: async (token, city_id, funcClose, options = {}) => {
        if (token && get().orderCreationInFlight?.token === token)
          return 'nothing';
        if (!token || token?.length == 0) {
          useHeaderStoreNew.getState().setActiveModalAuth(true);

          set({ DBClick: false });

          return;
        }
        if (
          String(get().typePay?.id || '').toLowerCase() === 'online' &&
          (useHeaderStoreNew.getState().token !== token ||
            useCitiesStore.getState().thisCity !== city_id)
        )
          return 'nothing';

        // =========================================================
        // NEW (Шаг 4): страховка от “старого оформления”
        // Если корзина НЕ обновлялась > 3 дней (или updatedAt отсутствует),
        // то сбрасываем оформление и НЕ создаём заказ.
        // =========================================================
        try {
          if (typeof window !== 'undefined') {
            const TTL_MS = 3 * 24 * 60 * 60 * 1000;

            const cartLs = getLocalStorageJson('setCart');
            const updatedAt = Number(cartLs?.updatedAt || 0);

            const expired = !updatedAt || Date.now() - updatedAt > TTL_MS;

            if (expired) {
              get().clearCheckoutData({ touch: true });

              // чтобы после сброса можно было сразу повторно нажать
              set({ DBClick: false });

              return 'nothing';
            }
          }
        } catch (e) {}

        if (get().DBClick === true) {
          return;
        } else {
          set({ DBClick: true });
        }
        get().cancelCardPayment();
        const checkoutRevision = get().cardPaymentRevision;
        const checkoutCity = useCitiesStore.getState().thisCity;
        const recommendationExperiment = getRecommendationExperiment();

        let data;
        let paymentFlowId = '';
        const typeOrder = get().typeOrder;

        const orderAddr = get().orderAddr;
        const xy =
          typeOrder === 'pic' ? null : getDeliveryCoordinates(orderAddr);
        if (typeOrder !== 'pic' && !xy) {
          set({
            DBClick: false,
            orderAddr: null,
            summDiv: 0,
          });
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось определить адрес доставки. Пожалуйста, выберите адрес из списка ещё раз.',
              false
            );
          return 'nothing';
        }
        //const promoName = sessionStorage.getItem('promo_name');
        const promoNameCandidate = Cookies.get('promo_name');
        const promoName = get().checkPromo?.st ? promoNameCandidate : '';

        let sdacha = get().sdacha;

        let ytoken = useHeaderStoreNew.getState().YToken;

        //sdacha = get().clearDataSdacha(sdacha);

        //самовывоз
        if (typeOrder == 'pic') {
          data = {
            type: 'create_order_pre',
            token,
            city_id,
            promoName: promoName ?? '',
            sdacha: 0,
            // comment: get().comment,
            comment: '',
            typePay: get().typePay.id,
            typeOrder: 1,
            point_id: get().orderPic.id,
            dateTimeOrder: JSON.stringify(
              get().dateTimeOrder ?? {
                date: '',
                name: 'В ближайшее время',
                id: -1,
              }
            ),
            cart: JSON.stringify(get().items),
            free_drive: get().free_drive,
            ytoken: ytoken,
            //rtoken: typeof window !== "undefined" ? window?.roistat?.getVisit?.() || 0 : 0,
            rtoken: 0,
            ...getVisitIds(),
          };
        } else {
          data = {
            type: 'create_order_pre',
            token,
            city_id,
            promoName: promoName ?? '',
            sdacha: sdacha,
            addr: JSON.stringify({ ...orderAddr, xy }),
            point_id: orderAddr.point_id,
            comment: get().comment,
            typePay: get().typePay.id,
            typeOrder: 0,
            dateTimeOrder: JSON.stringify(
              get().dateTimeOrder ?? {
                date: '',
                name: 'В ближайшее время',
                id: -1,
              }
            ),
            cart: JSON.stringify(get().items),
            free_drive: get().free_drive,
            ytoken: ytoken,
            //rtoken: typeof window !== "undefined" ? window?.roistat?.getVisit?.() || 0 : 0,
            rtoken: 0,
            ...getVisitIds(),
          };
        }

        const paymentMethod = String(get().typePay?.id || '').toLowerCase();
        const cardConfirmation =
          options.confirmation === 'redirect' ? 'redirect' : 'embedded';
        // Причина сбоя встроенной формы, после которого клиент выбрал страницу ЮKassa.
        const formFailure =
          cardConfirmation === 'redirect' &&
          typeof options.formFailure === 'string'
            ? options.formFailure
            : '';
        const checkoutFingerprint =
          paymentMethod === 'online'
            ? cardCheckoutFingerprint(get(), token, city_id)
            : '';
        const savedRequest =
          paymentMethod === 'online' ? readCardCheckoutRequest(token) : null;
        const sameAttempt =
          get().cardCheckoutAttemptActive &&
          savedRequest?.city === city_id &&
          savedRequest.fingerprint === checkoutFingerprint &&
          !['confirmed', 'canceled'].includes(get().paidConfirmationState);
        if (!sameAttempt) {
          // Повтор после сбоя загрузки скрипта (и уход на страницу ЮKassa) — та же попытка
          // оплаты: её события остаются в одной цепочке и видно, чем она закончилась.
          const retryAfterScriptFailure =
            paymentMethod === 'online' &&
            get().cardPreflightState === 'error' &&
            get().cardScriptFailures > 0;
          // Новое оформление не зависит от старого платежа. Его по-прежнему обрабатывает сервер.
          get().resetPaidConfirmation();
          clearPendingSbpOrder();
          clearCardCheckoutRequest(token);
          if (!retryAfterScriptFailure) endPaymentFlow();
          set({
            pendingSbpOrder: null,
            checkNewOrder: null,
            cardEmbeddedContext: null,
            cardHostedContext: null,
            cardHostedUrl: null,
            cardCheckoutAttemptActive: false,
          });
        }
        if (paymentMethod === 'online') data.checkout_guard = 1;
        const currentPreparation = () =>
          get().cardPaymentRevision === checkoutRevision &&
          useHeaderStoreNew.getState().token === token &&
          useCitiesStore.getState().thisCity === checkoutCity &&
          String(get().typePay?.id || '').toLowerCase() === paymentMethod &&
          cardCheckoutFingerprint(get(), token, city_id) ===
            checkoutFingerprint;
        if (paymentMethod === 'online') {
          const existing = readCardCheckoutRequest(token);
          const pending = get().pendingPaidOrder;
          if (sameAttempt && existing) {
            if (existing?.reference && !pending)
              get().registerPaidOrder(
                {
                  ...existing.reference,
                  city: existing.city,
                  method: 'online',
                  trackPurchase: false,
                },
                token
              );
            const embedded = get().cardEmbeddedContext;
            const hosted = get().cardHostedContext;
            const owns = (context) =>
              existing?.reference &&
              context?.owner === existing.owner &&
              context.city === city_id &&
              context.pointId === existing.reference.pointId &&
              context.orderId === existing.reference.orderId;
            if (
              existing?.confirmation === 'embedded' &&
              owns(embedded) &&
              get().paidConfirmationState === 'idle'
            ) {
              set({
                DBClick: false,
                cardPreflightState: 'idle',
                checkNewOrder: embedded.check,
              });
              await get().showCardPayment(
                embedded.confirmationToken,
                embedded.eventBase,
                funcClose
              );
              return 'wait_payment';
            }
            const hostedUrl = owns(hosted) ? hosted.url : null;
            set({
              DBClick: false,
              cardHostedUrl: hostedUrl,
              cardPreflightState:
                existing && !existing.reference
                  ? 'uncertain'
                  : hostedUrl
                    ? 'hosted'
                    : 'existing',
            });
            return 'wait_payment';
          }
          set({
            cardPreflightRetry: () =>
              currentPreparation()
                ? get().createOrder(token, city_id, funcClose)
                : 'nothing',
            cardPreflightHosted: async () => {
              if (!currentPreparation()) return 'nothing';
              const result = await get().createOrder(
                token,
                city_id,
                funcClose,
                { confirmation: 'redirect' }
              );
              if (
                result === 'wait_payment' &&
                get().cardPreflightState === 'hosted'
              )
                get().startHostedCardRedirect();
            },
          });
          if (
            cardConfirmation === 'redirect' &&
            !formFailure &&
            get().cardScriptFailures < 1
          ) {
            set({ DBClick: false, cardPreflightState: 'error' });
            return 'wait_payment';
          }
        }
        if (['online', 'pay_page', 'sbp'].includes(paymentMethod)) {
          paymentFlowId =
            paymentMethod === 'online'
              ? getPaymentFlowId({ create: false }) || beginPaymentFlow()
              : beginPaymentFlow();
          data.payment_flow_id = paymentFlowId;
          trackPaymentClientEvent('checkout_started', {
            payment_flow_id: paymentFlowId,
            payment_action: 'create_order_pre',
            payment_method: paymentMethod,
            point_id: data.point_id,
            amount_minor: Math.max(
              0,
              Math.round(Number(get().allPrice || 0) * 100)
            ),
            outcome: 'pending',
          });
        }

        if (paymentMethod === 'online') {
          const preflightBase = {
            payment_flow_id: paymentFlowId,
            payment_action: 'widget',
            payment_method: 'online',
            payment_confirmation: cardConfirmation,
          };
          if (cardConfirmation === 'embedded') {
            set({ cardPreflightState: 'loading' });
            const startedAt = Date.now();
            let failure = 'script_error';
            trackPaymentClientEvent('widget_script_started', {
              ...preflightBase,
              ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
              outcome: 'pending',
            });
            const Widget = await ensureYooMoneyCheckoutWidget(
              CARD_SCRIPT_TIMEOUT_MS,
              (reason) => {
                failure = reason;
              }
            );
            if (!currentPreparation()) {
              if (
                get().cardPaymentRevision === checkoutRevision &&
                useHeaderStoreNew.getState().token === token &&
                useCitiesStore.getState().thisCity === checkoutCity
              ) {
                set({ DBClick: false, cardPreflightState: 'idle' });
              }
              return 'nothing';
            }
            trackPaymentClientEvent(
              Widget ? 'widget_script_loaded' : 'widget_script_failed',
              {
                ...preflightBase,
                ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
                duration_ms: Date.now() - startedAt,
                outcome: Widget ? 'success' : 'error',
                ...(!Widget ? { reason: failure } : {}),
              }
            );
            if (!Widget) {
              set({
                DBClick: false,
                cardPreflightState: 'error',
                cardScriptFailures: get().cardScriptFailures + 1,
              });
              return 'wait_payment';
            }
            set({ cardScriptFailures: 0 });
          } else {
            trackPaymentClientEvent('hosted_payment_selected', {
              ...preflightBase,
              outcome: 'pending',
              // Уход после сбоя формы: причина, число неудачных показов и заказ,
              // у которого форма не открылась (новый заказ ещё не создан).
              ...(formFailure
                ? {
                    reason: formFailure,
                    widget_attempt: options.formAttempt?.count,
                    point_id: options.formAttempt?.point_id,
                    order_id: options.formAttempt?.order_id,
                  }
                : {}),
            });
            data.payment_confirmation = 'redirect';
          }
          if (!checkoutFingerprint || !currentPreparation()) {
            set({ DBClick: false, cardPreflightState: 'idle' });
            return 'nothing';
          }
          const marker = saveCardCheckoutRequest(
            token,
            {
              fingerprint: checkoutFingerprint,
              city: city_id,
              confirmation: cardConfirmation,
            },
            { requirePersistence: cardConfirmation === 'redirect' }
          );
          if (!marker) {
            set({ DBClick: false, cardPreflightState: 'storage_error' });
            return 'wait_payment';
          }
          set({
            cardPreflightState: 'creating',
            cardPreflightMessage: '',
            cardCheckoutAttemptActive: true,
          });
        }
        const checkoutId = checkoutIdFor(city_id);
        if (checkoutId) data.checkout_id = checkoutId;
        const checkoutStep = {
          checkoutId,
          token,
          city: city_id,
          typeOrder,
          payment: paymentMethod,
        };
        void trackCheckoutStep('submitted', checkoutStep);
        let json;
        const creation = { token };
        set({ orderCreationInFlight: creation });
        try {
          json = await api('cart', data);
        } catch (error) {
          if (paymentMethod !== 'online') throw error;
          json = {
            st: false,
            text: 'Не удалось получить ответ о создании заказа. Проверьте историю заказов.',
          };
        } finally {
          if (get().orderCreationInFlight === creation)
            set({ orderCreationInFlight: null });
        }
        if (json?.st !== true)
          void trackCheckoutStep('rejected', {
            ...checkoutStep,
            reason: json?.text,
          });

        if (paymentMethod === 'online') {
          const pointId = Number(
            json?.check?.order?.point_id ?? json?.payment_order?.point_id
          );
          const orderId = Number(
            json?.check?.order?.order_id ??
              json?.order_id ??
              json?.payment_order?.order_id
          );
          if (
            Number.isSafeInteger(pointId) &&
            pointId > 0 &&
            Number.isSafeInteger(orderId) &&
            orderId > 0
          ) {
            saveCardCheckoutRequest(token, {
              fingerprint: checkoutFingerprint,
              city: city_id,
              confirmation: cardConfirmation,
              reference: { pointId, orderId },
            });
          }
        }

        if (
          get().cardPaymentRevision !== checkoutRevision ||
          useCitiesStore.getState().thisCity !== checkoutCity ||
          String(get().typePay?.id || '').toLowerCase() !== paymentMethod ||
          (paymentMethod === 'online' && !currentPreparation())
        ) {
          if (
            paymentMethod !== 'online' ||
            (get().cardPaymentRevision === checkoutRevision &&
              useHeaderStoreNew.getState().token === token &&
              useCitiesStore.getState().thisCity === checkoutCity)
          )
            set({ DBClick: false });
          return 'nothing';
        }

        if (paymentMethod === 'online') set({ DBClick: false });
        else
          setTimeout(() => {
            set({ DBClick: false });
          }, 300);

        if (paymentMethod === 'online' && json?.st !== true) {
          const marker = readCardCheckoutRequest(token);
          if (
            json?.st === false &&
            json?.checkout_attempt === 'not_started' &&
            !marker?.reference &&
            marker?.fingerprint === checkoutFingerprint
          ) {
            clearCardCheckoutRequest(token);
            set({
              DBClick: false,
              cardPreflightState: 'rejected',
              cardPreflightMessage:
                typeof json?.text === 'string'
                  ? json.text.slice(0, 500)
                  : 'Проверьте данные заказа и попробуйте ещё раз.',
            });
            return 'wait_payment';
          }
          if (marker?.reference)
            get().registerPaidOrder(
              {
                ...marker.reference,
                city: marker.city,
                method: 'online',
                trackPurchase: false,
              },
              token
            );
          set({
            DBClick: false,
            cardPreflightState: marker?.reference ? 'existing' : 'uncertain',
            cardPreflightMessage:
              typeof json?.text === 'string' ? json.text.slice(0, 500) : '',
          });
          return 'wait_payment';
        }
        if (
          paymentMethod === 'online' &&
          !readCardCheckoutRequest(token)?.reference
        ) {
          set({ DBClick: false, cardPreflightState: 'uncertain' });
          return 'wait_payment';
        }

        if (json?.st === true) {
          if (json.check?.order) {
            const order = json.check.order;
            json.check = {
              ...json.check,
              order: {
                ...order,
                point_id: order.point_id ?? data.point_id,
                order_id: order.order_id ?? json.order_id,
                recommendationExperiment,
              },
            };
          }
          const paymentEventBase = {
            payment_flow_id: paymentFlowId,
            payment_action: 'create_order_pre',
            payment_method: paymentMethod,
            point_id: json?.check?.order?.point_id ?? data?.point_id,
            order_id: json?.check?.order?.order_id ?? json?.order_id,
            amount_minor: Math.max(
              0,
              Math.round(Number(get().allPrice || 0) * 100)
            ),
          };

          if (paymentFlowId) {
            trackPaymentClientEvent('order_created', {
              ...paymentEventBase,
              outcome: 'success',
              has_payment_session: Boolean(json?.pay?.pay?.confirmation),
            });
          }

          set({
            checkNewOrder: json?.check,
          });

          if (paymentMethod === 'online' || paymentMethod === 'sbp') {
            get().registerPaidOrder(
              {
                orderId: json?.check?.order?.order_id ?? json?.order_id,
                pointId: json?.check?.order?.point_id ?? data.point_id,
                city: city_id,
                method: paymentMethod,
                cartKey: paidCartKey(get().items),
                recommendationExperiment,
              },
              token,
              json?.check
            );

            //set({
            //  openPayForm: true
            //})

            if (paymentMethod === 'sbp') {
              const paymentUrl = sbpConfirmationUrl(
                json?.pay?.pay?.confirmation?.confirmation_url
              );
              const pending = savePendingSbpOrder({
                orderId: json?.check?.order?.order_id ?? json?.order_id,
                pointId: json?.check?.order?.point_id ?? data.point_id,
                city: city_id,
              });
              set({
                pendingSbpOrder: pending,
                sbpPaymentState: paymentUrl ? 'ready' : 'error',
                sbpPaymentUrl: paymentUrl,
              });
              if (!paymentUrl) {
                useHeaderStoreNew
                  .getState()
                  .setActiveModalAlert(
                    true,
                    'ЮKassa не вернула ссылку на оплату СБП. Для новой попытки оформите заказ заново.',
                    false
                  );
              }
            }

            if (paymentMethod === 'online') {
              trackPaymentClientEvent('provider_payment_created', {
                ...paymentEventBase,
                outcome: 'success',
                has_payment_session: Boolean(
                  json?.pay?.pay?.confirmation?.confirmation_token
                ),
              });
              if (cardConfirmation === 'redirect') {
                const hostedUrl = hostedCardConfirmationUrl(
                  json?.pay?.pay?.confirmation?.confirmation_url
                );
                const request = readCardCheckoutRequest(token);
                set({
                  DBClick: false,
                  cardHostedUrl: hostedUrl,
                  cardPreflightState: hostedUrl ? 'hosted' : 'existing',
                  cardHostedContext:
                    hostedUrl && request?.reference
                      ? {
                          ...request.reference,
                          owner: request.owner,
                          city: city_id,
                          url: hostedUrl,
                        }
                      : null,
                });
              } else {
                const request = readCardCheckoutRequest(token);
                set({
                  cardPreflightState: 'idle',
                  cardHostedUrl: null,
                  cardEmbeddedContext: request?.reference
                    ? {
                        ...request.reference,
                        owner: request.owner,
                        city: city_id,
                        check: json?.check,
                        confirmationToken:
                          json?.pay?.pay?.confirmation?.confirmation_token,
                        eventBase: paymentEventBase,
                      }
                    : null,
                });
                await get().showCardPayment(
                  json?.pay?.pay?.confirmation?.confirmation_token,
                  paymentEventBase,
                  funcClose
                );
              }
            }

            return 'wait_payment';
          } else {
            // try {
            //   const city_ru = useCitiesStore.getState().thisCityRu;

            //   const ym_data = {
            //     city: city_ru,
            //     type_pay: get().typePay?.name,
            //     typeOrder: typeOrder === 'pic' ? 'Самовывоз' : 'Доставка',
            //   };

            //   reachGoal('pay_order', ym_data);
            // } catch (error) {
            //   console.log('createOrder', error);
            // }

            return 'to_cart';
          }
        } else {
          if (paymentFlowId) {
            endPaymentFlow();
          }
          //показать ошибку
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(true, json?.text, false);

          return 'nothing';
        }

        // return json;

        // get().setCartLocalStorage();
      },

      // подтверждение заказа
      trueOrderCash: async (token, point_id, order_id) => {
        const paymentMethod = String(get().typePay?.id || '').toLowerCase();
        const orderMeta = get().checkNewOrder?.order;
        const numericOrderTypePay =
          orderMeta?.type_pay !== undefined &&
          orderMeta?.type_pay !== null &&
          String(orderMeta.type_pay).trim() !== ''
            ? Number(orderMeta.type_pay)
            : NaN;
        const isOrderMarkedOnline =
          Number(orderMeta?.online_pay) === 1 ||
          (!Number.isNaN(numericOrderTypePay) && numericOrderTypePay !== 1);
        const hasActiveOnlinePayment = Boolean(
          get().pendingSbpOrder ||
          get().cardEmbeddedContext ||
          get().cardHostedContext ||
          (get().cardPreflightState && get().cardPreflightState !== 'idle')
        );

        if (
          paymentMethod === 'online' ||
          paymentMethod === 'sbp' ||
          isOrderMarkedOnline ||
          hasActiveOnlinePayment
        ) {
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'Подтверждение оплаты при получении недоступно для онлайн-заказа.',
              false
            );
          return false;
        }

        if (get().DBClick === true) {
          return;
        } else {
          set({ DBClick: true });
        }

        let data = {
          type: 'order_true',
          token,
          point_id,
          order_id,
        };

        const json = await api('cart', data);

        setTimeout(() => {
          set({ DBClick: false });
        }, 300);

        if (json?.st === true) {
          removeLocalStorageItem('freeDrive');
          const city = useCitiesStore.getState().thisCity;
          void useProfileStore
            .getState()
            .getOrderList('zakazy', city, token, { force: true });
          void useProfileStore
            .getState()
            .getCountPromos_Orders(city, { force: true });
        } else {
          //показать ошибку
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(true, json?.text, false);
        }

        return json?.st;
      },

      clearCartData: () => {
        clearCheckoutId();
        get().cancelCardPayment();
        get().resetCardPreflight();
        removeLocalStorageItem('setCart');
        removeSessionStorageItem('promo_name');
        Cookies.remove('promo_name');

        set({
          items: [],
          //itemsOnDops: [],
          cart_is: 'all',
          itemsOffDops: [],
          itemsWithPromo: [],

          dopListCart: [],
          itemsCount: 0,
          allPrice: 0,
          allPriceWithoutPromo: null,

          promoInfo: null,
          checkPromo: null,
          free_drive: 0,
          itemsPromo: [],
        });

        get().setCartLocalStorage();

        get().setDataPromoBasket();
        get().check_need_dops();
      },

      // получения товара для корзины и добавление промоТовара в корзину если есть и разделение корзины на товары без допов и доп товары
      getItems: () => {
        const items = get().items;
        const itemsWithPromo = get().itemsWithPromo;

        const allItems = [...items, ...itemsWithPromo];

        const rolly = !!allItems?.find(
          (item) =>
            parseInt(item.cat_id) === 4 ||
            parseInt(item.cat_id) === 10 ||
            parseInt(item.cat_id) === 13 ||
            parseInt(item.cat_id) === 12 ||
            parseInt(item.cat_id) === 9
        );
        const pizza = !!allItems?.find((item) => parseInt(item.cat_id) === 14);

        if (rolly && !pizza) {
          set({ cart_is: 'rolly' });
        }

        if (!rolly && pizza) {
          set({ cart_is: 'pizza' });
        }

        if ((rolly && pizza) || (!rolly && !pizza)) {
          set({ cart_is: 'all' });
        }

        get().check_need_dops();

        get().setCartLocalStorage({ touch: false });
      },

      // установка данных для корзины если есть промик, в зависимости от промика
      setDataPromoBasket: () => {
        const items = get().items;
        const promoInfo = get().promoInfo;
        const checkPromo = get().checkPromo;

        const itemsCount = items.reduce((all, item) => all + item.count, 0);

        if (checkPromo?.st === true) {
          if (parseInt(promoInfo?.promo_action) === 2) {
            const itemsWithPromo = get().itemsWithPromo;
            const promoItemsCount = itemsWithPromo.reduce(
              (all, item) => all + parseInt(item?.count || 0),
              0
            );

            const itemsWithPromo__ = [...items, ...itemsWithPromo];

            const allPriceWithoutPromo = itemsWithPromo__.reduce(
              (all, it) => all + it.count * it.one_price,
              0
            );

            set({
              itemsCount: itemsCount + promoItemsCount,
              itemsWithPromo,
              allPriceWithoutPromo,
            });
          } else {
            set({ itemsCount: itemsCount, itemsWithPromo: [] });
          }

          // if(promoInfo?.promo_action === '3') {
          //   const promoId = promoInfo.items_on_price[0].id;
          //   const promo = items.find(item => item.item_id === promoId);
          //   if(promo) {
          //     set({ promoItemsFind: true });
          //   }
          // } else {
          //   set({ promoItemsFind: false });
          // }
        } else {
          set({ itemsCount });
        }

        if (!promoInfo?.status_promo) {
          const allPriceWithoutPromo = items.reduce(
            (all, it) => all + it.count * it.one_price,
            0
          );
          set({ allPriceWithoutPromo, allPrice: 0 });
        }

        get().getItems();
      },

      setNeedDops: (needDops) => {
        set({ needDops, ...getCartDisplayRows({ ...get(), needDops }) });
      },

      check_need_dops: () => set(getCartDisplayRows(get())),

      check_max_count: (item_id) => {
        let free_dops_in_cart = [];
        let unic_id = [];

        let my_cart = get().items;
        let my_cart_dop = get().itemsOffDops;
        let my_cart_promo = [
          ...(get().itemsPromo || []),
          ...(get().itemsWithPromo || []),
        ];
        let free_items = get().freeItems;
        let all_items = get().allItems;

        //let itemsOffDops = get().itemsOffDops;
        //let itemsWithPromo = get().itemsWithPromo;

        let check_item = all_items?.find(
          (item) => parseInt(item.id) == parseInt(item_id)
        );

        if (!check_item) return 0;

        if (
          parseInt(check_item.id) == 231 ||
          parseInt(check_item.id) == 232 ||
          parseInt(check_item.id) == 233 ||
          parseInt(check_item.id) == 351
        ) {
          return 1;
        }

        if (
          parseInt(check_item.type) != 3 ||
          (parseInt(check_item.id) !== 17 && parseInt(check_item.id) !== 237)
        ) {
          return 99;
        }

        if (!free_items) {
          return 99;
        }

        let all_max_count = 0;
        let my_free_count = 0;
        let this_my_free_count = 0;

        my_cart?.forEach((item_cart, key) => {
          let item_info = all_items?.find(
            (item) => parseInt(item.id) == parseInt(item_cart['item_id'])
          );
          let check_free = free_items?.find(
            (item) =>
              parseInt(item['item_id']) == parseInt(item_cart['item_id'])
          );

          if (
            check_free &&
            check_free.max_count &&
            parseInt(item_info.type) != 3
          ) {
            all_max_count += parseInt(check_free.max_count);
          }

          if (parseInt(item_info.id) == 17 || parseInt(item_info.id) == 237) {
            my_free_count += parseInt(item_cart['count']);
          }

          if (parseInt(item_info.id) == parseInt(item_id)) {
            this_my_free_count += parseInt(item_cart['count']);
          }

          free_items?.forEach((item) => {
            if (parseInt(item_cart['item_id']) == parseInt(item['item_id'])) {
              item['count_in_cart'] = parseInt(item_cart['count']);

              free_dops_in_cart.push(item);
              unic_id.push(parseInt(item['dop_item_id']));
            }
          });
        });

        my_cart_promo?.forEach((item_cart, key) => {
          let item_info = all_items?.find(
            (item) => parseInt(item.id) == parseInt(item_cart['item_id'])
          );
          let check_free = free_items?.find(
            (item) =>
              parseInt(item['item_id']) == parseInt(item_cart['item_id'])
          );

          if (
            check_free &&
            check_free.max_count &&
            parseInt(item_info.type) != 3
          ) {
            all_max_count += parseInt(check_free.max_count);
          }

          if (parseInt(item_info.id) == 17 || parseInt(item_info.id) == 237) {
            my_free_count += parseInt(item_cart['count']);
          }

          if (parseInt(item_info.id) == parseInt(item_id)) {
            this_my_free_count += parseInt(item_cart['count']);
          }

          free_items?.forEach((item) => {
            if (parseInt(item_cart['item_id']) == parseInt(item['item_id'])) {
              item['count_in_cart'] = parseInt(item_cart['count']);

              free_dops_in_cart.push(item);
              unic_id.push(parseInt(item['dop_item_id']));
            }
          });
        });

        my_cart_dop?.forEach((item_cart, key) => {
          let item_info = all_items?.find(
            (item) => parseInt(item.id) == parseInt(item_cart['item_id'])
          );
          let check_free = free_items?.find(
            (item) =>
              parseInt(item['item_id']) == parseInt(item_cart['item_id'])
          );

          if (
            check_free &&
            check_free.max_count &&
            parseInt(item_info.type) != 3
          ) {
            all_max_count += parseInt(check_free.max_count);
          }

          if (parseInt(item_info.id) == 17 || parseInt(item_info.id) == 237) {
            my_free_count += parseInt(item_cart['count']);
          }

          if (parseInt(item_info.id) == parseInt(item_id)) {
            this_my_free_count += parseInt(item_cart['count']);
          }

          free_items?.forEach((item) => {
            if (parseInt(item_cart['item_id']) == parseInt(item['item_id'])) {
              item['count_in_cart'] = parseInt(item_cart['count']);

              // free_dops_in_cart.push( item );
              unic_id.push(parseInt(item['dop_item_id']));
            }
          });
        });

        unic_id = [...new Set(unic_id)];

        let new_free_dop = [];

        unic_id?.forEach((unic_item, key) => {
          free_dops_in_cart?.forEach((item_free) => {
            if (parseInt(unic_item) == parseInt(item_free['dop_item_id'])) {
              let check = false;

              new_free_dop?.forEach((el, k) => {
                if (parseInt(el['item_id']) == parseInt(unic_item)) {
                  check = true;
                  new_free_dop[k]['count'] +=
                    item_free['count_in_cart'] * item_free['max_count'];
                }
              });

              if (!check) {
                new_free_dop.push({
                  item_id: parseInt(unic_item),
                  count_in_cart: item_free['count_in_cart'],
                  count: item_free['count_in_cart'] * item_free['max_count'],
                });
              }
            }
          });
        });

        let max_count = 99;

        if (new_free_dop?.length > 0) {
          let max_count2 = new_free_dop?.find(
            (item) =>
              parseInt(item['item_id']) == 17 ||
              parseInt(item['item_id']) == 237
          );
          max_count = new_free_dop?.find(
            (item) => parseInt(item['item_id']) == parseInt(item_id)
          );

          if (max_count) {
            max_count = parseInt(max_count['count']);

            if (my_free_count >= max_count) {
              return max_count - my_free_count;
            } else {
              return max_count;
            }
          }
        }

        return 0;
      },

      // добавления товара для корзины
      plus: (item_id) => {
        const id = Number(item_id);
        const isUtensil = (x) => x === 17 || x === 237;

        // если пытаемся добавить приборы — проверяем, есть ли "основные блюда"
        if (isUtensil(id)) {
          const cartAll = [
            ...(get().items || []),
            ...(get().itemsWithPromo || []),
          ];
          const allItems = get().allItems || [];

          const hasMainDish = cartAll.some((ci) => {
            const ciId = Number(ci.item_id ?? ci.id);
            if (isUtensil(ciId)) return false;

            // берём инфу из allItems, если в позиции корзины чего-то нет
            const full = allItems.find((a) => Number(a.id) === ciId);
            const catId = Number(ci.cat_id ?? full?.cat_id);
            const type = Number(ci.type ?? full?.type);

            // "не основное": допы(cat 7) + напитки(cat 5/6) + всё с type 3/4 (как в промо)
            if (catId === 7 || catId === 5 || catId === 6) return false;
            if (type === 3 || type === 4) return false;

            return true; // это "основное блюдо"
          });

          if (!hasMainDish) {
            useHeaderStoreNew
              .getState()
              .setActiveModalAlert(
                true,
                'Приборы положены только к блюдам',
                false
              );
            return;
          }
        }

        const currentItems = get().items;
        const maxCount = get().check_max_count(id);
        if (getExtraCount(currentItems, id) >= maxCount) return;

        const index = currentItems.findIndex(
          (item) => !item.disabled && getExtraItemId(item) === id
        );
        const items = [...currentItems];
        if (index >= 0) {
          const item = items[index];
          items[index] = { ...item, count: Number(item.count) + 1 };
        } else {
          const product = get().allItems?.find(
            (item) => Number(item.id) === id
          );
          if (!product) return;
          items.push({
            ...product,
            item_id: product.id,
            one_price: product.price,
            count: 1,
          });
        }

        const updated = index >= 0 ? items[index] : items[items.length - 1];
        useProfileStore
          .getState()
          .saveUserActions(
            'plus_item',
            updated.name,
            updated.one_price,
            item_id
          );
        const itemsCount = get().itemsCount + 1;
        const promoInfo = get().promoInfo;

        const allPriceWithoutPromo = items.reduce(
          (all, it) =>
            parseInt(all) + parseInt(it.count) * parseInt(it.one_price),
          0
        );

        set({ items, itemsCount, allPriceWithoutPromo });

        if (promoInfo) {
          const promoName = Cookies.get('promo_name');
          if (
            Cookies.get('promo_name') &&
            Cookies.get('promo_name').length > 0
          ) {
            const city = useCitiesStore.getState().thisCity;
            get().getInfoPromo(Cookies.get('promo_name'), city);
          } else {
            get().promoCheck();
          }
        } else {
          get().getItems();
        }

        get().check_need_dops();
        get().setCartLocalStorage();
      },

      addRecommendationToCart: (recommendation = {}, context = {}) => {
        const itemId = recommendation?.item_id ?? recommendation?.id;

        if (!itemId) {
          return;
        }

        const allItems = Array.isArray(get().allItems) ? get().allItems : [];
        const hasItemInCatalog = allItems.some(
          (item) => parseInt(item?.id) === parseInt(itemId)
        );

        if (!hasItemInCatalog) {
          set({
            allItems: [
              ...allItems,
              {
                ...recommendation,
                id: recommendation?.id ?? itemId,
                item_id: recommendation?.item_id ?? itemId,
                price: recommendation?.price ?? recommendation?.one_price,
                one_price: recommendation?.one_price ?? recommendation?.price,
                count: 0,
              },
            ],
          });
        }

        const countBefore = (get().items || []).reduce((count, item) => {
          if (parseInt(item?.item_id) !== parseInt(itemId)) {
            return count;
          }

          return count + Number(item?.count ?? 0);
        }, 0);

        get().plus(itemId);

        const countAfter = (get().items || []).reduce((count, item) => {
          if (parseInt(item?.item_id) !== parseInt(itemId)) {
            return count;
          }

          return count + Number(item?.count ?? 0);
        }, 0);

        if (countAfter > countBefore) {
          notifyRecommendationAdded();
          sendRecommendationAction({
            city: context?.city,
            itemId,
            recUuid: context?.recUuid,
            action: 'added',
            surface: context?.surface || 'item_page',
            position: context?.position,
            cartExperiment: context?.cartExperiment,
          });
        }
      },

      trackRecommendationAction: (context = {}) => {
        return sendRecommendationAction(context);
      },

      // вычитание товара из корзины
      minus: (item_id, type) => {
        let items = get().items;
        let itemsCount = get().itemsCount;
        const promoInfo = get().promoInfo;

        const id = Number(item_id);
        const firstIndex = items.findIndex(
          (item) => !item.disabled && getExtraItemId(item) === id
        );
        if (firstIndex < 0) return;

        const removeAll = type === 'zero';
        items = items.reduce((remaining, item, index) => {
          const matches = !item.disabled && getExtraItemId(item) === id;
          if (!matches || (!removeAll && index !== firstIndex)) {
            remaining.push(item);
            return remaining;
          }

          const count = Number(item.count);
          itemsCount -= removeAll ? count : 1;
          if (!removeAll && count > 1)
            remaining.push({ ...item, count: count - 1 });
          useProfileStore
            .getState()
            .saveUserActions('minus_item', item.name, item.one_price, item_id);
          return remaining;
        }, []);

        let check_dop = items?.filter(
          (item, key) =>
            parseInt(item.count) > 0 &&
            (parseInt(item.item_id) == 17 || parseInt(item.item_id) == 237)
        );

        if (check_dop.length == 0) {
          check_dop = 1;
        } else {
          check_dop = check_dop.length;
        }

        let max_count = 0;

        items.map((item, key) => {
          max_count = get().check_max_count(item.item_id);

          //max_count = parseInt(max_count / check_dop) - 2;

          if (max_count > 0 && max_count < 1) {
            max_count = 1;
          } else {
            max_count = parseInt(max_count);
          }

          if (parseInt(max_count) < 0) {
            items[key]['count'] =
              parseInt(item.count) + parseInt(max_count) >= 0
                ? parseInt(item.count) + parseInt(max_count)
                : 0;
          }
        });

        const allPriceWithoutPromo = items.reduce(
          (all, it) =>
            parseInt(all) + parseInt(it.count) * parseInt(it.one_price),
          0
        );

        if (!items.length) clearCheckoutId();
        set({ items, itemsCount, allPriceWithoutPromo });

        if (promoInfo) {
          if (
            Cookies.get('promo_name') &&
            Cookies.get('promo_name').length > 0
          ) {
            const city = useCitiesStore.getState().thisCity;

            get().getInfoPromo(Cookies.get('promo_name'), city);
          } else {
            get().promoCheck();
          }
          // get().promoCheck();
        } else {
          get().getItems();
        }

        get().check_need_dops();

        get().setCartLocalStorage();
      },

      setFreeDrive: (freeDrive) => {
        set({
          free_drive: parseInt(freeDrive),
        });
      },

      // вычисление времени заказа
      resolvePreorderBase: () => {
        const dto = get().dateTimeOrder;

        if (!dto || dto.id === -1 || dto.name === 'В ближайшее время') {
          return dayjs();
        }

        const dateStr = String(dto.date ?? '').trim();
        const timeStr = String(dto.id ?? '').trim(); // id = "HH:mm"

        if (dateStr && /^\d{2}:\d{2}$/.test(timeStr)) {
          return dayjs(`${dateStr} ${timeStr}`);
        }

        return dayjs();
      },

      // проверка промика
      promoCheck: () => {
        get().setDataPromoBasket();

        set({
          free_drive: 0,
          itemsWithPromo: [],
        });

        let tmp = 0,
          allPrice = 0;

        let promo_info = get().promoInfo;
        let my_cart = get().items;
        let allItems = get().allItems;

        tmp = 0;
        allPrice = 0;

        if (!allItems.length || !allItems) return;

        let new_my_cart = [];

        my_cart?.forEach((el_cart, key_cart) => {
          new_my_cart.push({
            name: el_cart.name,
            item_id: el_cart.item_id,
            count: el_cart.count,
            one_price: el_cart.one_price,
            all_price: parseInt(el_cart.one_price) * parseInt(el_cart.count),
            img_app: el_cart.img_app,
            cat_id: el_cart.cat_id,
            cat_name: el_cart?.cat_name,
          });
        });

        my_cart = new_my_cart;

        set({
          items: my_cart,
          itemsWithPromo: [],
        });

        let cart_new_promo = [];
        allPrice = my_cart.reduce(
          (sum, item) => sum + parseInt(item['all_price']),
          tmp
        );

        setTimeout(() => {
          set({
            allPrice: allPrice,
          });
        }, 100);

        let type_order = 0,
          point_id_dev = 0,
          point_id_pic = 0;

        type_order = get().typeOrder == 'pic' ? 1 : 0;
        point_id_dev = get().orderAddr
          ? parseInt(get().orderAddr?.point_id)
          : 0;
        point_id_pic = parseInt(get().orderPic?.id);

        let this_date = '',
          this_time = '',
          this_dow = '';

        const base = get().resolvePreorderBase();

        this_date = base.format('YYYY-MM-DD');
        this_time = base.format('HH:mm');
        this_dow = base.isoWeekday(); // 1 (Понедельник) - 7 (Воскресенье)

        // dayjs.extend(isoWeek)

        // if( parseInt( get().byTime ) == 0 ){
        //   this_date = dayjs(new Date()).format("YYYY-MM-DD");
        //   this_time = dayjs(new Date()).format("HH:mm");
        //   this_dow = dayjs(new Date()).isoWeekday();
        // }else{
        //   this_date = dayjs( get().datePreOrder ).format("YYYY-MM-DD");
        //   this_time = dayjs( get().timePreOrder ).format("HH:mm");
        //   this_dow = parseInt( dayjs( get().datePreOrder ).isoWeekday() );
        // }

        if (promo_info) {
          if (
            promo_info.status_promo === false ||
            promo_info.st === false ||
            !promo_info.limits
          ) {
            const promoMessage =
              promoResponseText(promo_info) ||
              'Промокод не найден. Возможно, его уже активировали.';

            set({
              promoInfo: {
                ...promo_info,
                text: promoMessage,
              },
            });

            return {
              st: false,
              text: promoMessage,
            };
          }

          const limits = promo_info.limits;
          const promoFalseText = promo_info?.promo_text?.false ?? '';

          if (limits?.date?.min && limits?.date?.max) {
            if (this_date >= limits.date.min && this_date <= limits.date.max) {
              // console.log('Промокод активен в эту дату.');
            } else {
              // console.log(promo_info?.promo_text?.false ?? 'Промокод не активен в эту дату.');
              return {
                st: false,
                text: promoFalseText,
              };
            }
          }

          if (limits?.time && limits.time.min != 0 && limits.time.max != 0) {
            if (this_time >= limits.time.min && this_time <= limits.time.max) {
              // console.log('Промокод активен в это время.');
            } else {
              // console.log(promo_info?.promo_text?.false ?? 'Промокод не активен в это время.');
              return {
                st: false,
                text: promoFalseText,
              };
            }
          }

          // console.log( 'limits', promo_info.limits.point_id )
          // console.log( 'type_order', type_order )
          // console.log( 'point_id_dev', point_id_dev )
          // console.log( 'point_id_pic', point_id_pic, get().orderPic )

          // if( promo_info.limits.point_id != 0 ){
          //   if( (type_order == 0 && point_id_dev == promo_info.limits.point_id) || (type_order == 1 && point_id_pic == promo_info.limits.point_id) ){

          //   }else{
          //     return {
          //       st: false,
          //       text: 'Ой, в этом кафе промокод не работает. Проверьте адрес кафе.'
          //     }
          //   }
          // }

          if (limits?.summ && (limits.summ.min != 0 || limits.summ.max != 0)) {
            if (
              allPrice >= limits.summ.min &&
              (limits.summ.max >= allPrice || limits.summ.max == 0)
            ) {
            } else {
              if (allPrice < limits.summ.min) {
                return {
                  st: false,
                  text: 'Эх, не хватает суммы для активации промокода! Может, добавим в корзину что-нибудь ещё?',
                };
              }

              if (allPrice > limits.summ.max) {
                return {
                  st: false,
                  text: 'Ой, сумма заказа для этого промокода слишком большая. Пожалуйста, проверьте лимит промокода.',
                };
              }
            }
          }

          if (limits?.dows) {
            if (parseInt(limits.dows[this_dow]) == 0) {
              return {
                st: false,
                text: 'К сожалению, сегодня промокод не работает. Пожалуйста, проверьте дни работы промокода.',
              };
            }
          }

          if (limits?.type_order) {
            const promoTypeOrder = parseInt(limits.type_order);

            if (promoTypeOrder === 2 && type_order !== 1) {
              return {
                st: false,
                text: 'Вот незадача! Этот промокод действует только на самовывоз.',
              };
            }

            if (promoTypeOrder === 3 && type_order !== 0) {
              return {
                st: false,
                text: 'Вот незадача! Этот промокод действует только на доставку.',
              };
            }

            if (promoTypeOrder === 4) {
              return {
                st: false,
                text: 'Вот незадача! Этот промокод действует только при заказе в кафе.',
              };
            }
          }

          if (limits?.only_kassa) {
            if (parseInt(limits.only_kassa) == 1) {
              return {
                st: false,
                text: 'Вот незадача! Этот промокод действует только при заказе в кафе.',
              };
            }
          }

          if (Array.isArray(limits?.items) && limits.items.length > 0) {
            let check = 0;
            let this_item = null;

            limits.items.map((need_item) => {
              this_item = new_my_cart?.find(
                (item) => item.item_id == need_item
              );

              if (this_item) {
                check++;
              }
            });

            if (limits.items.length != check) {
              return {
                st: false,
                text: promoFalseText,
              };
            }
          }

          set({
            free_drive: parseInt(limits?.free_drive) || 0,
          });

          let all_price = 0,
            count_sale = 0,
            this_item = null;

          //скидка
          if (parseInt(promo_info.promo_action) == 1) {
            const sale = promo_info?.sale || {};
            //товары
            if (parseInt(sale.cat_sale) == 1) {
              count_sale = parseInt(sale.count_sale);

              my_cart?.forEach((el_cart, key_cart) => {
                this_item = allItems?.find(
                  (item) => item.id == el_cart.item_id
                );

                if (
                  this_item &&
                  parseInt(this_item.type) != 3 &&
                  parseInt(this_item.type) != 4
                ) {
                  sale.sale_action?.forEach((el_promo) => {
                    if (parseInt(el_cart.item_id) == parseInt(el_promo)) {
                      if (parseInt(sale.type_price) == 1) {
                        //рубли

                        if (count_sale > 0) {
                          all_price =
                            parseInt(el_cart.one_price) *
                              parseInt(el_cart.count) -
                            parseInt(count_sale);

                          if (all_price <= 0) {
                            all_price = 1;
                          }

                          count_sale -=
                            parseInt(el_cart.one_price) *
                            parseInt(el_cart.count);

                          my_cart[key_cart].new_one_price = parseInt(
                            el_cart.one_price
                          );
                          my_cart[key_cart].all_price = all_price;
                        }
                      } else {
                        //проценты

                        all_price =
                          parseInt(el_cart.all_price) -
                          (parseInt(el_cart.all_price) / 100) *
                            parseInt(count_sale);

                        my_cart[key_cart].new_one_price = parseInt(
                          el_cart.one_price
                        );
                        my_cart[key_cart].all_price = parseInt(all_price);
                      }
                    }
                  });
                }
              });
            }

            //категории
            if (parseInt(sale.cat_sale) == 2) {
              count_sale = parseInt(sale.count_sale);

              my_cart?.forEach((el_cart, key_cart) => {
                this_item = allItems?.find(
                  (item) => item.id == el_cart.item_id
                );

                if (
                  this_item &&
                  parseInt(this_item.type) != 3 &&
                  parseInt(this_item.type) != 4
                ) {
                  sale.sale_action?.forEach((el_promo) => {
                    if (parseInt(this_item.cat_id) == parseInt(el_promo)) {
                      if (parseInt(sale.type_price) == 1) {
                        //рубли

                        if (count_sale > 0) {
                          all_price =
                            parseInt(el_cart.one_price) *
                              parseInt(el_cart.count) -
                            parseInt(count_sale);

                          if (all_price <= 0) {
                            all_price = 1;
                          }

                          count_sale -=
                            parseInt(el_cart.one_price) *
                            parseInt(el_cart.count);

                          my_cart[key_cart].new_one_price = parseInt(
                            el_cart.one_price
                          );
                          my_cart[key_cart].all_price = all_price;
                        }
                      } else {
                        //проценты

                        all_price =
                          parseInt(el_cart.all_price) -
                          (parseInt(el_cart.all_price) / 100) *
                            parseInt(count_sale);

                        my_cart[key_cart].new_one_price = parseInt(
                          el_cart.one_price
                        );
                        my_cart[key_cart].all_price = parseInt(all_price);
                      }
                    }
                  });
                }
              });
            }

            //все кроме допов и напитков
            if (parseInt(sale.cat_sale) == 3) {
              count_sale = parseInt(sale.count_sale);

              my_cart?.forEach((el_cart, key_cart) => {
                this_item = allItems?.find(
                  (item) => item.id == el_cart.item_id
                );

                if (
                  this_item &&
                  parseInt(this_item.type) != 3 &&
                  parseInt(this_item.type) != 4
                ) {
                  if (parseInt(sale.type_price) == 1) {
                    //рубли

                    if (count_sale > 0) {
                      all_price =
                        parseInt(el_cart.one_price) * parseInt(el_cart.count) -
                        parseInt(count_sale);

                      if (all_price <= 0) {
                        all_price = 1;
                      }

                      count_sale -=
                        parseInt(el_cart.one_price) * parseInt(el_cart.count);

                      my_cart[key_cart].new_one_price = parseInt(
                        el_cart.one_price
                      );
                      my_cart[key_cart].all_price = all_price;
                    }
                  } else {
                    //проценты

                    all_price =
                      parseInt(el_cart.all_price) -
                      (parseInt(el_cart.all_price) / 100) *
                        parseInt(count_sale);

                    my_cart[key_cart].new_one_price = parseInt(
                      el_cart.one_price
                    );
                    my_cart[key_cart].all_price = parseInt(all_price);
                  }
                }
              });
            }

            //на самый деешвый товар в корзине ( кроме допов )
            if (parseInt(sale.cat_sale) === 444) {
              count_sale = parseInt(sale.count_sale);

              // 1. Находим индекс самой дешёвой позиции,
              //    исключив type 3 и 4 (допы/напитки)
              let minIndex = -1;
              let minPrice = Infinity;

              my_cart.forEach((el_cart, idx) => {
                const this_item = allItems?.find(
                  (it) => it.id == el_cart.item_id
                );
                if (!this_item || [3, 4].includes(parseInt(this_item.type)))
                  return; // пропускаем
                if (parseInt(el_cart.one_price) < minPrice) {
                  minPrice = parseInt(el_cart.one_price);
                  minIndex = idx;
                }
              });

              // 2. Если нашли товар — применяем скидку
              if (minIndex > -1) {
                const el_cart = my_cart[minIndex];

                if (parseInt(sale.type_price) === 1) {
                  // --- скидка фикс. суммой ---
                  let all_price =
                    parseInt(el_cart.one_price) * parseInt(el_cart.count) -
                    count_sale;

                  if (all_price <= 0) all_price = 1;

                  my_cart[minIndex].new_one_price = parseInt(el_cart.one_price);
                  my_cart[minIndex].all_price = all_price;
                } else {
                  // --- скидка в процентах ---
                  const all_price =
                    parseInt(el_cart.all_price) -
                    (parseInt(el_cart.all_price) / 100) * count_sale;

                  my_cart[minIndex].new_one_price = parseInt(el_cart.one_price);
                  my_cart[minIndex].all_price = parseInt(all_price);
                }
              }
            }

            //все
            if (parseInt(sale.cat_sale) == 7) {
              count_sale = parseInt(sale.count_sale);

              my_cart?.forEach((el_cart, key_cart) => {
                this_item = allItems?.find(
                  (item) => item.id == el_cart.item_id
                );

                if (
                  parseInt(el_cart.all_price) > 0 &&
                  parseInt(el_cart.count) > 0
                ) {
                  if (parseInt(sale.type_price) == 1) {
                    //рубли

                    if (count_sale > 0) {
                      all_price =
                        parseInt(el_cart.one_price) * parseInt(el_cart.count) -
                        parseInt(count_sale);

                      if (all_price <= 0) {
                        all_price = 1;
                      }

                      count_sale -=
                        parseInt(el_cart.one_price) * parseInt(el_cart.count);

                      my_cart[key_cart].new_one_price = parseInt(
                        el_cart.one_price
                      );
                      my_cart[key_cart].all_price = all_price;
                    }
                  } else {
                    //проценты

                    all_price =
                      parseInt(el_cart.all_price) -
                      (parseInt(el_cart.all_price) / 100) *
                        parseInt(count_sale);

                    my_cart[key_cart].new_one_price = parseInt(
                      el_cart.one_price
                    );
                    my_cart[key_cart].all_price = parseInt(all_price);
                  }
                }
              });
            }

            tmp = 0;
            allPrice = 0;

            allPrice = my_cart.reduce(
              (sum, item) => sum + item['all_price'],
              tmp
            );

            set({
              allPrice: allPrice,
              items: my_cart,
            });

            get().setDataPromoBasket();

            return {
              st: true,
              text: promo_info?.promo_text?.true ?? '',
            };
          }

          //добавление товара
          if (parseInt(promo_info.promo_action) == 2) {
            promo_info?.items_add?.forEach((el) => {
              this_item = allItems?.find(
                (item) => parseInt(item.id) == parseInt(el.item_id)
              );

              if (this_item) {
                cart_new_promo.push({
                  item_id: el.item_id,
                  count: el.count,
                  one_price: this_item['price'],
                  all_price: el.price,
                  name: this_item['name'],
                  img_app: this_item.img_app,
                  disabled: true,
                  cat_id: this_item.cat_id,
                });
              }
            });

            tmp = 0;
            allPrice = 0;

            allPrice = my_cart.reduce(
              (sum, item) => sum + parseInt(item['all_price']),
              tmp
            );

            tmp = 0;

            allPrice += cart_new_promo.reduce(
              (sum, item) => sum + parseInt(item['all_price']),
              tmp
            );

            set({
              itemsWithPromo: cart_new_promo,
              allPrice: allPrice,
            });

            get().getItems();
          }

          //товар за цену
          if (parseInt(promo_info.promo_action) == 3) {
            if (
              Array.isArray(promo_info?.items_on_price) &&
              promo_info.items_on_price.length > 0
            ) {
              my_cart?.forEach((el_cart, key_cart) => {
                promo_info?.items_on_price?.forEach((el_promo) => {
                  if (parseInt(el_cart.item_id) == parseInt(el_promo.id)) {
                    my_cart[key_cart].new_one_price = parseInt(el_promo.price);
                    my_cart[key_cart].all_price =
                      parseInt(el_promo.price) * parseInt(el_cart.count);
                  }
                });
              });

              tmp = 0;
              allPrice = 0;

              allPrice = my_cart.reduce(
                (sum, item) => sum + parseInt(item['all_price']),
                tmp
              );

              set({
                allPrice: allPrice,
              });
            }
          }

          set({
            items: my_cart,
          });

          get().setDataPromoBasket();

          return {
            st: true,
            text: promo_info?.promo_text?.true ?? '',
          };
        } else {
          get().setDataPromoBasket();

          return {
            st: false,
            text: promo_info?.promo_text?.false,
            test: promo_info,
          };
        }
      },

      // получение данных для карты
      getMapCart: async (this_module, city) => {
        if (!city) return false;
        const initialCity = useCitiesStore.getState().thisCity;
        if (initialCity && initialCity !== city) return false;
        const revision = get().cartMapRevision + 1;
        const current = () =>
          get().cartMapRevision === revision &&
          useCitiesStore.getState().thisCity === initialCity;
        set({
          cartMapRevision: revision,
          cartMapLoadState: 'loading',
          center_map: null,
          zones: [],
          points: [],
        });
        let json;
        try {
          json = await api(this_module, {
            type: 'get_addr_zone_web',
            city_id: city,
          });
        } catch {
          json = null;
        }
        if (!current()) return false;
        const center = getStreetMapCenterFromJson(json);
        if (
          json?.st === false ||
          !Array.isArray(json?.zones) ||
          !json.zones.length ||
          !Array.isArray(json?.points) ||
          !center
        ) {
          if (!json?.transport_error) {
            captureMapStateIssue('Cart map response is incomplete', {
              source: 'useCartStore.getMapCart',
              city,
              module: this_module,
              hasJson: Boolean(json),
            });
          }

          set({
            cartMapLoadState: 'error',
            center_map: null,
            zones: [],
            points: [],
          });

          return false;
        }
        const validObjects = (items) =>
          items
            .filter((item) => item && typeof item === 'object')
            .map((item) => ({ ...item, image: 'default#image' }));
        set({
          cartMapLoadState: 'ready',
          center_map: {
            center,
            zoom:
              typeof window !== 'undefined' && window.innerWidth < 601
                ? 10.6
                : 11.5,
            controls: [],
          },
          zones: validObjects(json.zones),
          points: validObjects(json.points),
        });

        setTimeout(() => {
          if (current())
            get().changePointClick(get().orderPic?.name ?? '', {
              touch: false,
            });
        }, 100);
        return true;
      },

      // изменение состояния точки по клику на Карте
      changePointClick: (addr, opts = { touch: true }) => {
        let zones = get().zones;
        const pointList = get().pointList;

        const orderPic = pointList?.find((point) => point.name === addr);

        if (
          !withYMapsReady(
            () => {
              const img = window.ymaps.templateLayoutFactory.createClass(
                "<div class='my-img'>" +
                  "<img alt='' src='/Favikon.png' />" +
                  '</div>'
              );

              zones = zones.map((item) => {
                if (item.addr === addr) {
                  item.image = img;
                } else {
                  item.image = 'default#image';
                }
                return item;
              });

              set({ zones, orderPic: orderPic ?? null });

              get().setCartLocalStorage({ touch: opts.touch });
            },
            {
              source: 'useCartStore.changePointClick',
              addr,
            }
          )
        ) {
          return;
        }
      },

      repeatOrder: (order) => {
        const city = useCitiesStore.getState().thisCity;

        const allItems = get().allItems;
        const orderItems = Array.isArray(order?.order_items)
          ? order.order_items
          : [];

        if (allItems.length == 0) {
          return;
        }

        const missingItemIds = orderItems
          .filter(
            (item) =>
              !allItems?.find(
                (it) => parseInt(it.id) === parseInt(item.item_id)
              )
          )
          .map((item) => item?.item_id);

        if (missingItemIds.length > 0) {
          Sentry.captureMessage('repeatOrder contains unavailable items', {
            level: 'warning',
            tags: {
              kind: 'repeat_order_missing_items',
            },
            extra: {
              missingItemIds,
              orderId: order?.order?.order_id || null,
            },
          });

          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось повторить заказ: одна или несколько позиций больше не в продаже.',
              false
            );
          return;
        }

        set({
          items: [],
          //itemsOnDops: [],
          itemsOffDops: [],
          itemsWithPromo: [],

          typeOrder: parseInt(order?.order?.type_order_) == 2 ? 'pic' : 'dev',
          orderPic:
            parseInt(order?.order?.type_order_) == 2
              ? order?.order?.pic_info
              : null,
          point_id: order?.order?.point_id,

          comment: order?.order?.comment,
          sdacha: order?.order?.sdacha,

          cart_is: 'all',
        });

        if (parseInt(order?.order?.type_order_) == 1) {
          get().setAddrDiv(order?.order?.street_info);
          get().setSummDiv(order?.order?.street_info?.sum_div ?? 0);
        }

        //if( order?.order?.promo_name?.length > 0 ){
        get().getInfoPromo(order?.order?.promo_name ?? '', city);
        //}

        //const itemsWithPromo = get().itemsWithPromo;

        const my_cart = [];

        orderItems.forEach((item) => {
          const sourceItem = allItems?.find(
            (it) => parseInt(it.id) === parseInt(item.item_id)
          );
          if (!sourceItem) {
            return;
          }

          const count = parseInt(item?.count) > 0 ? parseInt(item.count) : 1;
          const price = parseInt(sourceItem?.price) || 0;
          const itemId = parseInt(sourceItem?.id);

          my_cart.push({
            ...sourceItem,
            count,
            one_price: price,
            item_id: itemId,
          });
        });

        if (my_cart.length === 0) {
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось повторить заказ: товары больше недоступны.',
              false
            );
          return;
        }

        const allPriceWithoutPromo = my_cart.reduce(
          (all, it) =>
            parseInt(all) + parseInt(it.count) * parseInt(it.one_price),
          0
        );
        const itemsCount = my_cart.reduce(
          (all, it) => parseInt(all) + parseInt(it.count),
          0
        );

        set({
          items: my_cart,
          itemsCount,
          allPriceWithoutPromo,
        });

        // "повтор заказа" = пользователь обновил корзину.
        // Поэтому обновляем updatedAt (touch:true).
        get().cancelCardPayment();
        get().resetCardPreflight();
        get().resetPaidConfirmation();
        clearCardCheckoutRequest(useHeaderStoreNew.getState().token);
        clearPendingSbpOrder();
        set({
          pendingSbpOrder: null,
          checkNewOrder: null,
          cardEmbeddedContext: null,
          cardHostedContext: null,
          cardHostedUrl: null,
        });
        get().setCartLocalStorage({ touch: true });

        get().getItems();

        //get().check_need_dops();

        //get().setCartLocalStorage();

        useProfileStore.getState().closeOrder();

        const matches = useHeaderStoreNew.getState().matches;

        if (matches) {
          // мобилка: сразу open_card + open_basket
          useProfileStore.getState().saveUserActions('open_card', '', 0);
          reachGoal('open_basket');

          setTimeout(() => {
            window.location.href = '/' + city + '/cart';
          }, 500);
        } else {
          // ПК: только open_card (open_basket будет по кнопке "Оформить заказ")
          useProfileStore.getState().saveUserActions('open_card', '', 0);

          useHeaderStoreNew.getState().setActiveBasket(true);
        }
      },

      checkFreeDrive: async (token) => {
        /*if(!token) return;

    const data = {
      type: 'checkFreeDrive',
      token
    };

    const json = await api('cart', data);

    set({
      show_checkFreeDrive: true,
    })*/
      },
    }),
    shallow
  )
);

export const useContactStore = reuseHotStore(
  'contact',
  createWithEqualityFn(
    (set, get) => ({
      myAddr: [],
      phone: '',
      disable: true,
      point: '',
      openModalChoose: false,
      location_user: null,
      zones: [],
      center_map: null,
      points_zone: [],

      polygon_options_default: {
        fillColor: 'rgba(53, 178, 80, 0.15)',
        strokeColor: '#35B250',
        strokeWidth: 5,
        fillOpacity: 1,
      },
      polygon_options_active: {
        strokeColor: '#DD1A32',
        fillColor: 'rgba(221, 26, 50, 0.15)',
        fillOpacity: 1,
        strokeWidth: 5,
      },
      polygon_options_none: {
        fillColor: '#000000',
        strokeColor: '#000000',
        fillOpacity: 0.001,
        strokeWidth: 0,
      },

      ya_metrik: {
        togliatti: 47085879,
        samara: 47085879,
      },

      // звонок по телефону при клике на телефон на странице Контакты в мобильной версии
      clickPhoneMobile: (city) => {
        window.location.href = `tel:${get()
          .phone.split(/[\s,(),-]+/)
          .join('')}`;

        try {
          reachGoal('call_from_site', { city }, city);
        } catch (error) {
          console.log('clickPhoneMobile', error);
        }
      },

      // получение геопозиции клиента на карте в мобильной версии
      getUserPosition: () => {
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            const { latitude, longitude } = coords;

            set({ location_user: [latitude, longitude] });

            setTimeout(() => {
              set({ location_user: null });
            }, 300000);
          },
          ({ message }) => {
            useHeaderStoreNew
              .getState()
              .setActiveModalAlert(
                true,
                'Не удалось определить местоположение. ' + message
              );
          },
          {
            enableHighAccuracy: true,
          }
        );
      },

      // открытие/закрытие карты с выбором точек/городов на странице Адреса в мобильной версии
      setActiveModalChoose: (active) => {
        set({ openModalChoose: active });
      },

      // получение данных для карты
      getMap: async (this_module, city) => {
        if (!city) return;

        //set({ disable: true });

        const data = {
          type: 'get_addr_zone_web',
          city_id: city,
        };

        const json = await api(this_module, data);

        if (json?.transport_error || json?.st === false) {
          return;
        }

        if (!Array.isArray(json?.zones) || json.zones.length === 0) {
          captureMapStateIssue('Contacts map response does not contain zones', {
            source: 'useContactStore.getMap',
            city,
            module: this_module,
            hasJson: Boolean(json),
          });

          set({
            center_map: null,
            zones: [],
            points_zone: [],
            myAddr: [],
            phone: '',
          });

          return;
        }

        let points_zone = [];

        json?.zones.map((point) => {
          if (point['zone_origin'].length > 0) {
            points_zone.push({
              zone: JSON.parse(point['zone_origin']),
              addr: point.addr,
              options: get().polygon_options_default,
            });
            return point;
          }
        });

        let zoomSize;

        if (window.innerWidth < 601) {
          zoomSize = 10.6;
        } else {
          zoomSize = 11.5;
        }

        json?.zones?.forEach((point) => (point.image = 'default#image'));

        set({
          center_map: {
            center: [
              json?.zones[0].xy_center_map.latitude,
              json?.zones[0].xy_center_map.longitude,
            ],
            zoom: zoomSize,
            controls: [],
            behaviors: [
              'drag',
              'dblClickZoom',
              'rightMouseButtonMagnifier',
              'multiTouch',
            ],
          },
          zones: json?.zones,
          points_zone,
          phone: json?.zones[0].phone,
          myAddr: json?.zones?.filter(
            (value, index, self) =>
              index === self.findIndex((t) => t.addr === value.addr)
          ),
        });

        const matches = useHeaderStoreNew.getState().matches;

        if (matches) {
          setTimeout(() => {
            get().choosePointMap(false);
          }, 300);
        }
      },

      // выбор точки для страницы Контакты в мобильной версии
      choosePointMap: (point) => {
        const pointList = get().myAddr;

        if (point) {
          const pointFind = pointList?.find((item) => item.addr === point);

          set({ openModalChoose: false });

          get().changePointClick(pointFind?.addr);
        } else {
          const firstPoint = pointList?.[0];

          if (!firstPoint?.addr) {
            captureMapStateIssue(
              'Contacts map has no default point to select',
              {
                source: 'useContactStore.choosePointMap',
              }
            );
            return;
          }

          get().changePointClick(firstPoint.addr);
        }
      },

      // изменение состояния точки по клику
      changePointClick: (addr) => {
        const disable = get().disable;
        let zones = Array.isArray(get().zones) ? get().zones : [];
        let points_zone = Array.isArray(get().points_zone)
          ? get().points_zone
          : [];
        let myAddr = Array.isArray(get().myAddr) ? get().myAddr : [];

        if (
          !withYMapsReady(
            () => {
              const img = window.ymaps.templateLayoutFactory.createClass(
                "<div class='my-img'>" +
                  "<img alt='' src='/Favikon.png' />" +
                  '</div>'
              );

              let center;

              zones = zones.map((item) => {
                if (item.addr === addr) {
                  center = [item.xy_point.latitude, item.xy_point.longitude];
                  return { ...item, image: img };
                }
                return { ...item, image: 'default#image' };
              });

              points_zone = points_zone.map((item) => {
                if (disable) {
                  return {
                    ...item,
                    options:
                      item.addr === addr
                        ? get().polygon_options_active
                        : get().polygon_options_default,
                  };
                }
                return item;
              });

              myAddr = myAddr.map((item) => ({
                ...item,
                color: item.addr === addr ? '#DD1A32' : null,
              }));

              let zoomSize;

              if (window.innerWidth < 601) {
                zoomSize = 11;
              } else {
                zoomSize = 12;
              }

              set({
                points_zone,
                zones,
                myAddr,
                point: addr,
                center_map: {
                  center,
                  zoom: zoomSize,
                  controls: [],
                  behaviors: [
                    'drag',
                    'dblClickZoom',
                    'rightMouseButtonMagnifier',
                    'multiTouch',
                  ],
                  duration: 1000,
                },
              });
            },
            {
              source: 'useContactStore.changePointClick',
              addr,
            }
          )
        ) {
          return;
        }
      },

      // изменение состояния карты/точек при клике вне точек
      changePointNotHover: (event) => {
        const type = event?.get?.('target')?.getType?.();

        if (type === 'yandex#map') {
          const disable = get().disable;
          const zones = (Array.isArray(get().zones) ? get().zones : []).map(
            (item) => ({ ...item, image: 'default#image' })
          );
          const myAddr = (Array.isArray(get().myAddr) ? get().myAddr : []).map(
            (addr) => ({ ...addr, color: null })
          );
          const points_zone = (
            Array.isArray(get().points_zone) ? get().points_zone : []
          ).map((item) =>
            disable ? { ...item, options: get().polygon_options_default } : item
          );

          set({ myAddr, zones, points_zone });
        }
      },

      // показывать/не показывать границы зон доставки
      disablePointsZone: () => {
        const nextDisable = !get().disable;
        set({ disable: nextDisable });

        const rawPointsZone = get().points_zone;
        if (!Array.isArray(rawPointsZone) || rawPointsZone.length === 0) {
          return;
        }

        const myAddr = get().myAddr;
        const chooseAddr = Array.isArray(myAddr)
          ? myAddr.find((addr) => addr?.color)
          : null;

        const points_zone = rawPointsZone.map((item) => ({
          ...item,
          options: nextDisable
            ? chooseAddr?.addr === item.addr
              ? get().polygon_options_active
              : get().polygon_options_default
            : get().polygon_options_none,
        }));

        set({ points_zone });
      },
    }),
    shallow
  )
);

export const useAkciiStore = reuseHotStore(
  'akcii',
  createWithEqualityFn(
    (set) => ({
      actii: [],

      getAktia: (bannerList) => {
        const all_items = useCartStore.getState().allItems;

        bannerList = bannerList.map((new_banner) => {
          if (new_banner?.info && Object.keys(new_banner?.info).length > 0) {
            //скидка
            if (parseInt(new_banner.info.promo_action) == 1) {
            }

            //добавляет товар
            if (parseInt(new_banner.info.promo_action) == 2) {
              new_banner.info.items_add.map((item, key) => {
                let find_item = all_items?.find(
                  (f_item) => parseInt(f_item.id) == parseInt(item.item_id)
                );

                new_banner.info.items_add[key]['img_app'] = find_item?.img_app;
              });

              return (new_banner.actiItems = new_banner.info.items_add);
            }

            //товар за цену
            if (parseInt(new_banner.info.promo_action) == 3) {
              new_banner.info.items_on_price.map((item, key) => {
                new_banner.info.items_on_price[key]['img_app'] =
                  all_items?.find(
                    (f_item) => parseInt(f_item.id) == parseInt(item.id)
                  )['img_app'];
              });

              return (new_banner.actiItems = new_banner.info.items_on_price);
            }

            return (new_banner.typePromo = new_banner.info.promo_action);
          } else {
            new_banner?.item?.map((item, key) => {
              let find_item = all_items?.find(
                (f_item) => parseInt(f_item.id) == parseInt(item.item_id)
              );

              if (find_item) {
                new_banner.item[key] = find_item;
              }
            });

            new_banner.actiItems = new_banner?.item ?? [];
            new_banner.typePromo = 0;
          }

          return new_banner;
        });

        set({
          actii: bannerList,
        });
      },
    }),
    shallow
  )
);

// helper: при отмене заказа order_id/point_id может не сохранится в сторе, возможно на старых телефонах из-за потери состояния, точно не понятно
const resolveOrderIds = (get) => {
  const st = get();
  return {
    order_id:
      st?.dataOrder?.order_id ?? st?.modalOrder?.order?.order_id ?? null,
    point_id:
      st?.dataOrder?.point_id ?? st?.modalOrder?.order?.point_id ?? null,
  };
};

export const useProfileStore = reuseHotStore(
  'profile',
  createWithEqualityFn(
    persist(
      (set, get) => ({
        promoListActive: [],
        promoListOld: [],
        orderList: [],
        userInfo: {},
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
        addressLoadState: 'idle',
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
          useHeaderStoreNew.getState().setActiveModalSelectAddress(false, []);
          useHeaderStoreNew.getState().showLoad(false);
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
          useHeaderStoreNew.getState().setActiveModalSelectAddress(false, []);
          useHeaderStoreNew.getState().showLoad(false);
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
            ...(useCitiesStore.getState().thisCityList ?? []),
          ].find(({ id }) => Number(id) === Number(cityId))?.name;
          if (!city) return;
          try {
            const res = await apiAddress(city, value);
            if (!current()) return;
            set({
              street_list: (res?.results ?? []).map((str) => ({
                name: str?.title?.text,
                title: str?.subtitle?.text,
                full: str,
              })),
            });
          } catch {
            if (current()) set({ street_list: [] });
          }
        },

        chooseStreet: (addr, pd = get().addressEntrance) => {
          if (!addr?.full) {
            get().setAddressInput(
              typeof addr === 'string' ? addr : (addr?.name ?? '')
            );
            return get().verifyAddressInput();
          }
          const cityName = [
            ...(get().cityList ?? []),
            ...(useCitiesStore.getState().thisCityList ?? []),
          ].find(({ id }) => Number(id) === Number(get().active_city))?.name;
          const address = buildStreetAddress(
            addr.full.address?.component,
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
            useHeaderStoreNew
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
          let yearList = [];

          if (list.length) {
            yearList = list.reduce((arr, item) => {
              return (arr = [...arr, ...[{ name: item.year }]]);
            }, []);
            set({ orderList: list }); // для тестирования
          }

          set({ openModalYear: active, yearList });
        },

        // открытие/закрытие модалки с указанием адреса в Адресах доставки и при Оформлении заказа
        setActiveAddressModal: async (active, id, city = '') => {
          if (active) {
            if (useHeaderStoreNew.getState().city !== city) {
              const findCity = useCitiesStore
                .getState()
                .thisCityList.find((item) => item.link === city);

              if (findCity) {
                useCitiesStore.getState().setThisCity(findCity?.link);
                useCitiesStore.getState().setThisCityRu(findCity?.name);

                city = findCity?.link;
              }
            }

            set({ openModalAddress: active, streetId: id, city });

            get().getMapMobile(id, city);
          } else {
            get().clearAddr();
            set({
              openModalAddress: active,
              streetId: 0,
              city: '',
              infoAboutAddr: null,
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
              type: 'get_data_for_streets',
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
              ? getAddressLabel(json.this_info)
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
          let data = {
            type: 'get_my_promos',
            city_id: city,
            user_id: userToken,
          };

          let json = await api(this_module, data);

          set({
            promoListActive: json?.active_list,
            promoListOld: json?.old_list,
            city: city,
          });
        },
        ...createOrderHistoryActions({
          set,
          get,
          request: api,
          getToken: () => useHeaderStoreNew.getState().token,
          getCity: () => useCitiesStore.getState().thisCity,
        }),
        getUserInfo: async (this_module, city, userID) => {
          if (userID && userID?.length > 0) {
            let data = {
              type: 'get_my_info',
              city_id: city,
              user_id: userID,
            };

            let json = await api(this_module, data);

            const uid = json?.user?.id;

            if (uid) {
              window.dataLayer = window.dataLayer || [];
              window.dataLayer.push({ event: 'userId', user_id: String(uid) });
              // console.log('[dataLayer] userId pushed:', uid);

              // добавить id клиента для всех счётчиков
              setUserIdAll(uid);
            }

            syncSentryUser(json?.user, city);

            set({
              // shortName: json?.user?.name ? json?.user?.name?.substring(0, 1).toUpperCase() + json?.user?.fam?.substring(0, 1).toUpperCase() : '',
              shortName: json?.user?.name
                ? json?.user?.name?.substring(0, 1).toUpperCase()
                : '',
              userInfo: json?.user,
              streets: json?.streets,
              city: city,
              securityNotice: json?.security_notice ?? null,
              securityNoticeUserId: uid ?? null,
            });
          }
        },

        getCountPromos_Orders: (city, { force = false } = {}) => {
          const token = useHeaderStoreNew.getState().token;
          if (
            !token ||
            (!force &&
              typeof document !== 'undefined' &&
              document.visibilityState === 'hidden')
          )
            return Promise.resolve();
          const pending = get().countsPending;
          if (!force && pending?.token === token && pending?.city === city)
            return pending.promise;
          const promise = (async () => {
            try {
              const json = await api('zakazy', {
                type: 'get_my_count_orders_promos',
                city_id: city,
                user_id: token,
              });
              if (
                useHeaderStoreNew.getState().token !== token ||
                get().countsPending?.promise !== promise ||
                useCitiesStore.getState().thisCity !== city ||
                json?.st === false
              )
                return;
              const promo = Number.parseInt(json?.count_promo, 10);
              const orders = Number.parseInt(json?.count_orders, 10);
              if (Number.isFinite(promo) && Number.isFinite(orders))
                set({ count_promo: promo, count_orders: orders });
            } catch {
              // Сбой фонового счётчика не должен прерывать работу страницы.
            } finally {
              if (get().countsPending?.promise === promise)
                set({ countsPending: null });
            }
          })();
          set({ countsPending: { token, city, promise } });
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

        updateUser: async (this_module, city, userToken) => {
          let data = {
            type: 'update_user',
            city_id: city,
            user_id: userToken,
            user: JSON.stringify(get().userInfo),
          };

          let json = await api(this_module, data);

          get().getUserInfo(this_module, city, userToken);
        },

        getOrder: async (this_module, city, userToken, order_id, point_id) => {
          let data = {
            type: 'get_order',
            city_id: city,
            user_id: userToken,
            order_id: order_id,
            point_id: point_id,
          };

          let json = await api(this_module, data);

          if (!json?.order) return;

          json.order.point_id = point_id;
          json.order.order_id = order_id;

          set({
            modalOrder: json,
            openModal: true,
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
          if (!order_id || !point_id) {
            const ids = get().dataOrder;
            const modal = get().modalOrder?.order;
            order_id = order_id || ids?.order_id || modal?.order_id;
            point_id = point_id || ids?.point_id || modal?.point_id;
          }

          if (!order_id || !point_id) return;

          const data = {
            type: 'get_order',
            city_id: city,
            user_id: userToken,
            order_id,
            point_id,
            __background: true,
          };

          const json = await api(this_module, data);

          if (!json?.order) return;

          json.order.point_id = point_id;
          json.order.order_id = order_id;

          set({ modalOrder: json });
        },

        closeOrder: () => {
          set({
            openModal: false,
            modalOrder: {},
            dataOrder: null,
          });
        },
        openModalDel: (order_id = null, point_id = null) => {
          set({
            openModalDelete: true,
            dataOrder: order_id && point_id ? { order_id, point_id } : null,
          });
        },
        closeModalDel: () => {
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
          if (!text || !text.trim()) {
            useHeaderStoreNew
              .getState()
              .setActiveModalAlert(
                true,
                'Укажите причину отмены заказа',
                false
              );
            return;
          }

          const { order_id, point_id } = resolveOrderIds(get);

          if (!order_id || !point_id) {
            useHeaderStoreNew
              .getState()
              .setActiveModalAlert(
                true,
                'Откройте заказ заново и попробуйте отменить ещё раз',
                false
              );
            return;
          }

          let data = {
            type: 'close_order',
            user_id: userToken,
            ans: text,
            order_id,
            point_id,
          };

          let json = await api(this_module, data);

          if (json?.st === true) {
            const cityId = useCitiesStore.getState().thisCity;

            get().closeModalDel();
            get().closeOrder();
            get().getOrderList('zakazy', cityId, userToken);

            reachGoal('del_order', { text }, cityId);

            try {
              //roistat.event.send('del_order');
            } catch (e) {
              console.log(e);
            }
          } else {
            useHeaderStoreNew
              .getState()
              .setActiveModalAlert(true, json?.text, false);
          }
        },

        // Принимать можно только варианты последней проверки текущего черновика.
        setAddress: (address) => {
          const candidates = get().addressCandidates;
          if (
            !candidates ||
            candidates.revision !== get().addressRevision ||
            !candidates.addrs.includes(address)
          )
            return false;
          const addressInput = getAddressLabel(address);
          set({
            chooseAddrStreet: address,
            addressInput,
            choose_street: '',
            center_map: {
              center: address?.xy,
              zoom: window.innerWidth < 601 ? 10.6 : 11.5,
              controls: [],
            },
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
          if (get().addressPending?.key === key)
            return get().addressPending.promise;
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
            useHeaderStoreNew
              .getState()
              .setActiveModalAlert(
                true,
                'Укажите улицу и номер дома, например: улица Маршала Жукова, 58',
                false
              );
            useHeaderStoreNew.getState().showLoad(false);
            return Promise.resolve(false);
          }
          const city = get().active_city;
          const current = () =>
            get().addressRevision === revision && get().active_city === city;
          set({ is_fetch: true });
          useHeaderStoreNew.getState().showLoad(true);
          const promise = (async () => {
            try {
              const json = await api('profile', {
                type: 'check_street',
                city_id,
                street: String(street).trim(),
                pd: String(pd ?? '').trim(),
                home,
              });
              if (!current()) return false;
              if (json?.st === false) {
                showCheckoutApiError(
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
                    null,
                    'Найден другой номер дома. Проверьте адрес и уточните номер дома.'
                  );
                  return false;
                }
                const addressInput = getAddressLabel(address) || label;
                if (
                  String(pd ?? '').trim() &&
                  !address?.addressLine?.includes('подъезд')
                ) {
                  useHeaderStoreNew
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
                  center_map: {
                    center: address?.xy,
                    zoom: window.innerWidth < 601 ? 10.6 : 11.5,
                    controls: [],
                  },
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
                useHeaderStoreNew
                  .getState()
                  .setActiveModalSelectAddress(true, addrs);
              } else {
                showCheckoutApiError(
                  json,
                  'Адрес не найден, или указан не точно'
                );
              }
              return false;
            } catch {
              if (current())
                showCheckoutApiError(
                  null,
                  'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.'
                );
              return false;
            } finally {
              if (current()) {
                set({ is_fetch: false, addressPending: null });
                useHeaderStoreNew.getState().showLoad(false);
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
          useHeaderStoreNew.getState().setActiveModalSelectAddress(false, []);
          useHeaderStoreNew.getState().showLoad(false);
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

          set({ is_fetch_save_new_addr: true });
          try {
            if (Number(city_id) !== Number(get().active_city)) return;
            get().setAddressEntrance(pd);
            if (!(await get().verifyAddressInput())) return;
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
            const selectedAddress = verified.chooseAddrStreet;
            let data = {
              type: 'save_new_addr',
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

            let json = await api('profile', data);

            if (json?.st === true) {
              if (json?.addr) {
                useCartStore.getState().setAddrDiv(json?.addr);
                useCartStore.getState().setSummDiv(json?.addr?.sum_div);
                useCartStore.getState().setActiveMenuCart(false, null);
              }

              get().closeModalAddr();
              get().getUserInfo('profile', get().city, token);

              set({
                openModalAddress: false,
              });

              useCartStore.getState().getMySavedAddr(city_id, {
                street: selectedAddress.street,
                home: selectedAddress.home,
              });
            } else {
              useHeaderStoreNew
                .getState()
                .setActiveModalAlert(true, json?.text, false);
            }
          } catch {
            showCheckoutApiError(
              null,
              'Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.'
            );
          } finally {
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

          set({ is_fetch_save_new_addr: true });
          try {
            if (Number(city_id) !== Number(get().active_city)) return;
            get().setAddressEntrance(pd);
            if (!(await get().verifyAddressInput())) return;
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
            const selectedAddress = verified.chooseAddrStreet;
            let data = {
              type: 'update_addr',
              token: token,
              city_id: city_id,
              street: JSON.stringify({ street_id: verified.street_id }),
              pd: verified.addressEntrance,
              domophome: domophome === true ? 1 : 0,
              et: et,
              kv: kv,
              id: get().infoAboutAddr.id,
              comment: comment,
              is_main: is_main === true ? 1 : 0,
              nameAddr: nameAddr,
            };

            let json = await api('profile', data);

            if (json?.st === true) {
              get().closeModalAddr();
              get().getUserInfo('profile', get().city, token);

              set({
                openModalAddress: false,
              });

              useCartStore.getState().getMySavedAddr(city_id, {
                street: selectedAddress.street,
                home: selectedAddress.home,
              });
            } else {
              useHeaderStoreNew
                .getState()
                .setActiveModalAlert(true, json?.text, false);
            }
          } catch {
            showCheckoutApiError(
              null,
              'Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.'
            );
          } finally {
            set({ is_fetch_save_new_addr: false });
          }
        },
        delAddr: async (addr_id, token) => {
          let data = {
            type: 'del_my_addr',
            city_id: get().city,
            token: token,
            addr_id: addr_id,
          };

          let json = await api('profile', data);

          if (json?.st === true) {
            get().getUserInfo('profile', get().city, token);
          }
        },
        updateStreetList: async (city_id) => {
          if (city_id === null || city_id == '') {
            return;
          }

          let data = {
            type: 'get_city_street_zone',
            city_id: city_id,
          };

          let json = await api('profile', data);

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
          if (!get().thisMAP?.geoObjects) {
            captureMapStateIssue('Profile map instance is unavailable', {
              source: 'useProfileStore.setMapZone',
            });
            return;
          }

          if (
            !withYMapsReady(
              () => {
                get().thisMAP.geoObjects.removeAll();

                zones.map((zone, key) => {
                  get().thisMAP.geoObjects.add(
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
                        hideIconOnBalloonOpen: false,
                      }
                    )
                  );
                });

                get().thisMAP.setCenter([city_center[0], city_center[1]], 11);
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
          if (!get().thisMAP?.geoObjects) {
            captureMapStateIssue('Profile map instance is unavailable', {
              source: 'useProfileStore.setAddrPoint',
            });
            return;
          }

          if (
            !withYMapsReady(
              () => {
                let objectManager = new window.ymaps.ObjectManager();

                let json2 = {
                  type: 'FeatureCollection',
                  features: [],
                };

                json2.features.push({
                  type: 'Feature',
                  id: -1,
                  geometry: {
                    type: 'Point',
                    coordinates: [point[0], point[1]],
                  },
                });

                objectManager.objects.options.set({
                  iconLayout: 'default#image',
                  iconImageHref: '/Frame.png',
                });

                objectManager.add(json2);

                get().thisMAP.geoObjects.add(objectManager);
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
          let geoObjects = get().thisMAP.geoObjects;

          geoObjects.each(function (object) {
            if (object['geometry'] === null) {
              get().thisMAP.geoObjects.remove(object);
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

          const city = useCitiesStore.getState().thisCity;
          const trackEvent = useYandexMetrika(city);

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

          const token_tmp =
            (await useHeaderStoreNew.getState().token_tmp) ?? '';

          const normalizeActionData = (value) => {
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

          let data = {
            type: 'save_user_actions',
            user_id: useHeaderStoreNew.getState().token,
            user_token: token_tmp ?? '',
            city_id: city,
            event: event,
            data: normalizeActionData(param),
          };

          let json = await api('profile', data);
        },
      }),
      {
        name: 'profile',
        storage: createJSONStorage(() => sessionStorage),
        partialize: (s) => ({ dataOrder: s.dataOrder }),
      }
    ),
    shallow
  )
);

export const useFooterStore = reuseHotStore(
  'footer',
  createWithEqualityFn(
    (set, get) => ({
      links: {},
      linksCity: '',
      linksLoadedAt: 0,

      setLinks: (links, city = '') => {
        if (!links || typeof links !== 'object' || Array.isArray(links)) {
          return;
        }

        set({
          links,
          linksCity: city || get().linksCity,
          linksLoadedAt: Date.now(),
        });
      },

      getData: async (this_module, city) => {
        if (!city) {
          return get().links;
        }

        const { links, linksCity, linksLoadedAt } = get();
        const hasLinks = Boolean(
          links && typeof links === 'object' && Object.keys(links).length > 0
        );
        const now = Date.now();
        const requestKey = String(city);

        if (
          hasLinks &&
          linksCity === city &&
          now - Number(linksLoadedAt || 0) < FOOTER_CACHE_TTL_MS
        ) {
          return links;
        }

        if (footerInFlightPromise && footerInFlightKey === requestKey) {
          return footerInFlightPromise;
        }

        let data = {
          type: 'get_page_info',
          city_id: city,
          page: 'info',
        };

        footerInFlightKey = requestKey;

        footerInFlightPromise = api(this_module, data)
          .then((json) => {
            if (
              json?.st === false ||
              !json?.page ||
              typeof json.page !== 'object'
            ) {
              return get().links;
            }

            set({
              links: json.page,
              linksCity: city,
              linksLoadedAt: Date.now(),
            });

            return json.page;
          })
          .finally(() => {
            if (footerInFlightKey === requestKey) {
              footerInFlightPromise = null;
              footerInFlightKey = '';
            }
          });

        return footerInFlightPromise;
      },
    }),
    shallow
  )
);

export const useCitiesStore = reuseHotStore(
  'cities',
  createWithEqualityFn(
    (set) => ({
      thisCity: null,
      thisCityRu: '',
      thisCityList: [],
      setThisCity: (city) => {
        set({
          thisCity: city,
        });
      },
      setThisCityRu: (city) => {
        set({
          thisCityRu: city,
        });
      },
      setThisCityList: (cityList) => {
        set({
          thisCityList: cityList,
        });
      },
    }),
    shallow
  )
);

export const useHomeStore = reuseHotStore(
  'home',
  createWithEqualityFn(
    (set, get) => ({
      bannerList: [],
      bannersCity: '',
      bannersToken: '',
      bannersLoadedAt: 0,
      itemsCatCity: '',
      itemsCatLoadedAt: 0,
      itemsCatSource: 'none',
      CatsItems: [],
      category: [],
      openItem: null,
      openItemStack: [],
      isOpenModal: false,
      typeModal: 'start',
      typeModal_dop: 'start',
      foodValue: false,

      activeSlider: true,

      openModalBanner: false,
      banner: null,
      swiper: null,

      openBannerItems: [],
      typePromo: 0,

      // стили для меню категории в мобилке, в зависимости от скролла
      cat_position: false,

      isOpenFilter: false,
      filterActive: false,
      //transition_menu_pc: '1.1552346570397vw',
      transition_menu_mobile: '0',
      CatsItemsCopy: [],
      // tag_filter: [],
      tag_filter: '',
      badge_filter: '',
      text_filter: '',
      all_tags: [],

      pageBanner: null,

      openItemCard: false,
      item_card: null,

      // Состояние фильтра применяется при рендере каталога (cardItems.js).
      applyCurrentFilters: () => {},

      // закрытие модалки товара в списке сетов
      closeItemModal: () => {
        let state = {},
          title = '',
          url = updateRouteQuery(
            window.location.pathname +
              window.location.search +
              window.location.hash,
            'item',
            null
          );

        window.history.pushState(state, title, url);

        set({
          openItemCard: false,
          foodValue: false,
          item_card: null,
        });
      },

      // сброс фильтра на главной странице
      resetFilter: () => {
        set({
          badge_filter: '',
          tag_filter: '',
          text_filter: '',
        });
      },

      // установить тэги для фильтра на главной странице
      setAllTags: (tags) => {
        set({
          all_tags: tags,
        });
      },

      // фильтр по наименованию товара на главной странице
      filterText: (event) => {
        if (!event) {
          set({ text_filter: '' });
          get().resetFilter();

          return;
        }

        let text_filter = event.target.value;

        if (text_filter) {
          useProfileStore
            .getState()
            .saveUserActions('choose_tag_text', text_filter);

          set({ text_filter, badge_filter: '', tag_filter: '' });
          get().scrollToTargetAdjusted();
        } else {
          get().resetFilter();
        }
      },

      // фильтр товаров по badges на главной странице
      filterItemsBadge: (res, skipScroll = false) => {
        const badge_filter = get().badge_filter;

        set({ tag_filter: '', text_filter: '' });

        if (parseInt(res) !== parseInt(badge_filter)) {
          if (parseInt(res) === 2) {
            useProfileStore.getState().saveUserActions('choose_tag', 'Новинка');

            const cityId = useCitiesStore.getState().thisCity;
            reachGoal('choose_tag', { tag: 'Новинка' }, cityId);
            reachGoal('Тэг Новинка', { tag: 'Новинка' }, cityId);
            reachGoalMain('click_tag_novinka');
          }

          if (parseInt(res) === 1) {
            reachGoalMain('click_tag_hit');
          }

          if (!skipScroll) {
            get().scrollToTargetAdjusted();
          }
          set({ badge_filter: res, tag_filter: '', text_filter: '' });
        } else {
          get().resetFilter();
        }
      },

      // фильтр товаров по тэгам на главной странице
      filterItems: (res, skipScroll = false) => {
        let tag_filter = get().tag_filter;

        if (parseInt(res) !== parseInt(tag_filter)) {
          let all_tags = get().all_tags;

          let find_tag = all_tags?.find(
            (tag) => parseInt(tag.id) === parseInt(res)
          );

          const cityId = useCitiesStore.getState().thisCity;

          reachGoal('choose_tag', { tag: find_tag?.name }, cityId);
          reachGoal(`Тэг ${find_tag?.name}`, { tag: find_tag?.name }, cityId);

          useProfileStore
            .getState()
            .saveUserActions('choose_tag', find_tag?.name);

          if (!skipScroll) {
            get().scrollToTargetAdjusted();
          }
          set({ tag_filter: res, badge_filter: '', text_filter: '' });
        } else {
          get().resetFilter();
        }
      },

      // скролл к списку товаров на главной при выборе тега или баджа в фильтре
      scrollToTargetAdjusted: () => {
        let offsetPosition;

        const matches = useHeaderStoreNew.getState().matches;

        if (matches) {
          const header = document
            .querySelector('.headerMobile')
            ?.getBoundingClientRect().height;

          const banner = document
            .querySelector('.BannerMobile')
            ?.getBoundingClientRect().height;

          const menu =
            document.querySelector('.menuCatMobile')?.getBoundingClientRect()
              .height * 0.75;

          //const filter = document.querySelector('.filterMobile')?.getBoundingClientRect().height;
          const filter = 0;

          offsetPosition = filter + banner - (header + menu);
        } else {
          const header =
            document.querySelector('.headerNew')?.getBoundingClientRect()
              .height / 2;

          const banner = document
            .querySelector('.BannerPC')
            ?.getBoundingClientRect().height;

          //const filter = document.querySelector('.filterPC')?.getBoundingClientRect().height;
          const filter = 0;

          offsetPosition = filter + banner + header;
        }

        window.scrollTo({
          top: offsetPosition + getHolidayHoursHeight(),
          //top: 0,
          behavior: 'smooth',
        });
      },

      // открыть/закрыть фильтр на главной странице
      setActiveFilter: (value) => {
        //const matches = useHeaderStoreNew.getState().matches;

        if (value) {
          // if(matches) {
          //const filter = document.querySelector('.filterMobile')?.getBoundingClientRect().height;

          //const width = document.querySelector('.headerMobile')?.getBoundingClientRect().width;

          //const transition_menu_mobile = (100 * ((filter) / width)) + 3.4188034188034 + 'vw';

          //set({transition_menu_mobile})

          // } else {
          //   const filter = document.querySelector('.filterPC')?.getBoundingClientRect().height;

          //   const width = document.getElementById('headerNew')?.getBoundingClientRect().width;

          //   const transition_menu_pc = (100 * ((filter) / width)) + 2.3104693140794 + 'vw';

          //   set({transition_menu_pc})
          // }

          setTimeout(() => {
            set({ filterActive: value });
          }, 500);
        } else {
          set({ filterActive: value });
          // set({ filterActive: value, transition_menu_mobile: '0', transition_menu_pc: '1.1552346570397vw' })
        }

        set({ isOpenFilter: value });

        if (!value) {
          //get().resetFilter();
        }
      },

      // установить стили для меню категории в мобилке, в зависимости от скролла
      setMenuCatPosition: (value) => {
        set({ cat_position: value });
      },

      setActiveModalCardItemMobile: (active, type) => {
        if (active == false) {
          let state = {},
            title = '',
            url = updateRouteQuery(
              window.location.pathname +
                window.location.search +
                window.location.hash,
              'item',
              null
            );

          window.history.pushState(state, title, url);

          if (type && type === 'dop') {
            set({ item_card: null });
          } else {
            get().closeModal();
            return;
          }
        }

        if (type && type === 'dop') {
          set({ openItemCard: active });
        } else {
          set({ isOpenModal: active });
        }
      },

      // getBanners: async (this_module, city) => {
      //   let token = '';

      //   if (typeof window !== 'undefined') {
      //     token = localStorage.getItem('token');
      //   }

      //   let data = {
      //     type: 'get_banners',
      //     city_id: city,
      //     token: token
      //   };

      //   let activePage = useHeaderStoreNew.getState().activePage;

      //   const json = await api(this_module, data);

      //   let bannerList = [];

      //   if( activePage == 'akcii' ){
      //     bannerList = json?.banners?.filter( (item) => parseInt(item.is_active_actii) == 1 );
      //   }

      //   if( activePage == 'home' || activePage == 'category' ){
      //     bannerList = json?.banners?.filter( (item) => parseInt(item.is_active_home) == 1 );
      //   }

      //   set({
      //     bannerList,
      //   });
      // },

      getBanners: async (this_module, city) => {
        if (!city) {
          return get().bannerList;
        }

        let token = '';

        if (typeof window !== 'undefined') {
          token = getLocalStorageItem('token') || '';
        }

        const requestKey = `${city}|${token}`;
        const now = Date.now();
        const { bannerList, bannersCity, bannersToken, bannersLoadedAt } =
          get();

        if (
          bannersCity === city &&
          bannersToken === token &&
          Array.isArray(bannerList) &&
          bannerList.length > 0 &&
          now - Number(bannersLoadedAt || 0) < BANNERS_CACHE_TTL_MS
        ) {
          return bannerList;
        }

        if (bannersInFlightPromise && bannersInFlightKey === requestKey) {
          return bannersInFlightPromise;
        }

        let data = {
          type: 'get_banners',
          city_id: city,
          token: token,
        };

        bannersInFlightKey = requestKey;

        bannersInFlightPromise = api(this_module, data)
          .then((json) => {
            if (json?.st === false && !Array.isArray(json?.banners)) {
              return get().bannerList;
            }

            const nextBannerList = Array.isArray(json?.banners)
              ? json.banners
              : [];

            set({
              bannerList: nextBannerList,
              bannersCity: city,
              bannersToken: token,
              bannersLoadedAt: Date.now(),
            });

            return nextBannerList;
          })
          .finally(() => {
            if (bannersInFlightKey === requestKey) {
              bannersInFlightPromise = null;
              bannersInFlightKey = '';
            }
          });

        return bannersInFlightPromise;
      },

      getOneBanner: async (this_module, city, link) => {
        let token = '';

        if (typeof window !== 'undefined') {
          token = getLocalStorageItem('token') || '';
        }

        let data = {
          type: 'get_banner_one',
          city_id: city,
          name: link,
          token: token,
        };

        const json = await api(this_module, data);

        if (!json?.banner) {
          useProfileStore.getState().saveUserActions('open_page_false', '');

          window.location.href = '/' + city + '/akcii';
        } else {
          useProfileStore
            .getState()
            .saveUserActions('open_page_banner', json?.banner?.name);

          set({
            pageBanner: json?.banner,
          });
        }
      },

      getItemsCat: async (this_module, city) => {
        if (!city) {
          return {
            category: get().category,
            items: get().CatsItems,
          };
        }

        const now = Date.now();
        const requestKey = String(city);
        const storageCache = readItemsCatCache(city);
        const stateBeforeCache = get();

        if (
          storageCache &&
          (stateBeforeCache?.itemsCatCity !== city ||
            !Array.isArray(stateBeforeCache?.CatsItems) ||
            stateBeforeCache?.CatsItems.length === 0)
        ) {
          set({
            CatsItems: storageCache.items,
            category: storageCache.category,
            CatsItemsCopy: storageCache.items,
            itemsCatCity: city,
            itemsCatLoadedAt: storageCache.loadedAt,
            itemsCatSource: 'cache',
          });
        }

        const {
          CatsItems,
          category,
          itemsCatCity,
          itemsCatLoadedAt,
          itemsCatSource,
        } = get();

        if (
          itemsCatSource === 'api' &&
          itemsCatCity === city &&
          Array.isArray(CatsItems) &&
          CatsItems.length > 0 &&
          now - Number(itemsCatLoadedAt || 0) < ITEMS_CAT_CACHE_TTL_MS
        ) {
          return {
            category,
            items: CatsItems,
          };
        }

        if (itemsCatInFlightPromise && itemsCatInFlightKey === requestKey) {
          return itemsCatInFlightPromise;
        }

        let data = {
          type: 'get_items_cat',
          city_id: city,
        };

        itemsCatInFlightKey = requestKey;

        itemsCatInFlightPromise = api(this_module, data)
          .then((json) => {
            if (
              json?.st === false ||
              !Array.isArray(json?.items) ||
              !Array.isArray(json?.main_cat)
            ) {
              const stateWithFallback = get();

              if (
                Array.isArray(stateWithFallback?.CatsItems) &&
                stateWithFallback?.CatsItems.length > 0
              ) {
                return {
                  category: stateWithFallback.category,
                  items: stateWithFallback.CatsItems,
                };
              }

              const storageFallback = readItemsCatCache(city);

              if (storageFallback) {
                set({
                  CatsItems: storageFallback.items,
                  category: storageFallback.category,
                  CatsItemsCopy: storageFallback.items,
                  itemsCatCity: city,
                  itemsCatLoadedAt: storageFallback.loadedAt,
                  itemsCatSource: 'cache',
                });
              }

              return {
                category: get().category,
                items: get().CatsItems,
              };
            }

            set({
              CatsItems: json?.items,
              category: json?.main_cat,

              // для тестов фильтра на главной
              CatsItemsCopy: json?.items,
              itemsCatCity: city,
              itemsCatLoadedAt: Date.now(),
              itemsCatSource: 'api',
            });

            saveItemsCatCache(city, json?.main_cat, json?.items);

            return {
              category: json?.main_cat,
              items: json?.items,
            };
          })
          .finally(() => {
            if (itemsCatInFlightKey === requestKey) {
              itemsCatInFlightPromise = null;
              itemsCatInFlightKey = '';
            }
          });

        return itemsCatInFlightPromise;
      },

      seedItemsCatFromPage: (cats = [], allItems = [], city = '') => {
        const safeCats = Array.isArray(cats) ? cats : [];
        const safeAllItems = Array.isArray(allItems) ? allItems : [];
        const safeCity = String(city ?? '').trim();
        const { itemsCatSource, itemsCatCity } = get();
        const currentCatsItems = Array.isArray(get().CatsItems)
          ? get().CatsItems
          : [];

        if (
          currentCatsItems.length > 0 &&
          (itemsCatSource === 'api' || itemsCatSource === 'cache') &&
          (safeCity.length === 0 || itemsCatCity === safeCity)
        ) {
          return {
            category: get().category,
            items: currentCatsItems,
          };
        }

        const normalizedCategory = safeCats.map((cat) => {
          const nestedCats = Array.isArray(cat?.cats) ? cat.cats : [];

          return {
            ...cat,
            cats: nestedCats.map((nested) => ({
              ...nested,
              cats: Array.isArray(nested?.cats) ? nested.cats : [],
              parent_id: nested?.parent_id ?? cat?.id ?? '0',
              main_link: nested?.main_link ?? cat?.main_link ?? cat?.link ?? '',
            })),
            parent_id: cat?.parent_id ?? '0',
            main_link: cat?.main_link ?? cat?.link ?? '',
          };
        });

        const hasNestedCategories = normalizedCategory.some(
          (cat) => Array.isArray(cat?.cats) && cat.cats.length > 0
        );
        const hasDetailedItems = hasDetailedItemsPayload(safeAllItems);

        if (!hasDetailedItems) {
          if (normalizedCategory.length > 0) {
            set({
              category: normalizedCategory,
            });
          }

          return {
            category:
              normalizedCategory.length > 0
                ? normalizedCategory
                : get().category,
            items: currentCatsItems,
          };
        }

        const leafCategories = hasNestedCategories
          ? normalizedCategory.flatMap((mainCat) =>
              (mainCat.cats || []).map((nested) => ({
                ...nested,
                main_id: mainCat.id,
                main_link: mainCat.main_link || mainCat.link || '',
                parent_id: nested?.parent_id ?? mainCat.id,
              }))
            )
          : normalizedCategory.map((cat) => ({
              ...cat,
              main_id: cat?.main_id ?? cat?.id,
              main_link: cat?.main_link ?? cat?.link ?? '',
              parent_id: cat?.parent_id ?? cat?.id,
            }));

        const itemsByCategory = new Map();

        safeAllItems.forEach((item) => {
          const catId = String(item?.cat_id ?? '');
          if (!catId) return;

          if (!itemsByCategory.has(catId)) {
            itemsByCategory.set(catId, []);
          }

          itemsByCategory.get(catId).push(item);
        });

        const currentCatsById = new Map(
          currentCatsItems
            .map((cat) => [String(cat?.id ?? ''), cat])
            .filter(([id]) => id.length > 0)
        );

        const leafById = new Map(
          leafCategories
            .map((cat) => [String(cat?.id ?? ''), cat])
            .filter(([id]) => id.length > 0)
        );

        // SSR `cats` иногда содержит только верхний уровень (например: rolly/pizza/zakuski),
        // а `all_items` — фактические leaf-категории (4, 10, 13 ...). Добавляем недостающие
        // категории по данным из `all_items`, чтобы не схлопывать выдачу до одной категории.
        for (const [catId, catItems] of itemsByCategory.entries()) {
          if (leafById.has(catId)) continue;

          const firstItem = (catItems || [])[0] || {};
          const currentMeta = currentCatsById.get(catId);

          leafById.set(catId, {
            id: catId,
            name: String(currentMeta?.name ?? firstItem?.cat_name ?? '').trim(),
            main_id: String(
              currentMeta?.main_id ?? currentMeta?.parent_id ?? catId
            ),
            main_link: String(currentMeta?.main_link ?? ''),
            link: String(currentMeta?.link ?? ''),
            parent_id: String(currentMeta?.parent_id ?? catId),
          });
        }

        const categoriesForItems = Array.from(leafById.values());

        const fallbackCatsItems = categoriesForItems
          .map((cat) => {
            const catId = String(cat?.id ?? '');
            const catName = String(cat?.name ?? '');
            const items = (itemsByCategory.get(catId) || []).map((item) => ({
              ...item,
              cat_id: item?.cat_id ?? catId,
              cat_name: item?.cat_name ?? catName,
              marc_desc: item?.marc_desc ?? '',
              tmp_desc: item?.tmp_desc ?? '',
              count_part: item?.count_part ?? '',
              count_part_new: item?.count_part_new ?? item?.count_part ?? '',
              weight: item?.weight ?? 0,
              size_pizza: item?.size_pizza ?? '',
              tags: Array.isArray(item?.tags) ? item.tags : [],
            }));

            return {
              id: catId,
              name: catName,
              main_id: String(cat?.main_id ?? cat?.parent_id ?? cat?.id ?? ''),
              main_link: String(cat?.main_link ?? cat?.link ?? ''),
              link: String(cat?.link ?? ''),
              items,
            };
          })
          .filter((cat) => cat.items.length > 0);

        if (!fallbackCatsItems.length) {
          return {
            category: get().category,
            items: get().CatsItems,
          };
        }

        // Не даём фоллбеку деградировать уже загруженный полный список категорий.
        if (
          currentCatsItems.length > fallbackCatsItems.length &&
          currentCatsItems.length > 0
        ) {
          return {
            category: get().category,
            items: currentCatsItems,
          };
        }

        set({
          category: normalizedCategory,
          CatsItems: fallbackCatsItems,
          CatsItemsCopy: fallbackCatsItems,
          itemsCatCity: safeCity || get().itemsCatCity || '',
          itemsCatLoadedAt: Date.now(),
          itemsCatSource: 'seed',
        });

        return {
          category: normalizedCategory,
          items: fallbackCatsItems,
        };
      },

      setCategory: (cats) => {
        set({
          category: cats,
        });
      },

      // получение данных выбранного товара
      getItem: async (this_module, city, item_id, type, options = {}) => {
        const recommendationsEnabled = isRecommendationsEnabled();
        const cartItemIds = recommendationsEnabled
          ? getCartItemIdsForRecommendations()
          : [];
        const data = {
          type: 'get_item',
          city_id: city,
          item_id: item_id,
          cart: cartItemIds.join(','),
        };

        let json = normalizeProductRecommendations(
          await api(this_module, data),
          {
            city,
            itemId: item_id,
          }
        );

        if (options?.withoutRecommendations || !recommendationsEnabled) {
          json = {
            ...json,
            recommendations: [],
            rec_uuid: '',
          };
        } else if (!type || type !== 'set') {
          const recommendationsJson = normalizeRecommendationsResponse(
            await fetchRecommendations({
              city,
              itemId: item_id,
              surface: 'item_page',
              limit: getRecommendationLimit(),
            })
          );

          json = {
            ...json,
            recommendations: recommendationsJson.recommendations,
            rec_uuid: recommendationsJson.rec_uuid,
          };
        }

        const currentStack = options?.forgetCurrentItem
          ? []
          : get().openItemStack || [];
        const currentOpenItem = get().openItem;
        const nextStack =
          options?.stackCurrentItem && currentOpenItem
            ? [
                ...currentStack,
                {
                  openItem: currentOpenItem,
                  typeModal: get().typeModal,
                  foodValue: get().foodValue,
                },
              ]
            : currentStack;

        if (json?.link && !options?.stackCurrentItem) {
          let state = { item_id: item_id, item_name: json?.name },
            title = json?.name,
            url = updateRouteQuery(
              window.location.pathname +
                window.location.search +
                window.location.hash,
              'item',
              json.link
            );

          window.history.pushState(state, title, url);
        } else if (!options?.stackCurrentItem) {
          if (type && type === 'set') {
            get().closeItemModal();
          } else {
            get().closeModal();
          }
        }

        useProfileStore
          .getState()
          .saveUserActions('open_item_home', json?.name, json?.price, item_id);

        ymDataLayer.push({
          ecommerce: {
            currencyCode: 'RUB',
            detail: {
              products: [
                {
                  id: item_id,
                  name: json?.name,
                  price: json?.price,
                  //"brand": "Яндекс / Яndex",
                  category: json?.cat_name,
                  //"variant" : "Красный цвет",
                  //"list": "Результаты поиска",
                  position: 1,
                },
              ],
            },
          },
        });

        if (type && type === 'set') {
          set({
            openItemCard: true,
            item_card: json,
            typeModal_dop: 'start',
          });
        } else {
          set({
            isOpenModal: true,
            openItem: json,
            typeModal: 'start',
            foodValue: false,
            openItemStack: nextStack,
          });
        }

        //set({
        // isOpenModal: true,
        // openItem: json,
        // typeModal: 'start',
        //});
      },

      // закрытие модального окна товара на главной странице
      closeModal: () => {
        const stack = get().openItemStack || [];

        if (stack.length > 0) {
          const prevItemState = stack[stack.length - 1];
          const prevItem = prevItemState?.openItem || null;

          if (prevItem?.link) {
            let state = { item_id: prevItem?.id, item_name: prevItem?.name },
              title = prevItem?.name,
              url = updateRouteQuery(
                window.location.pathname +
                  window.location.search +
                  window.location.hash,
                'item',
                prevItem.link
              );

            window.history.pushState(state, title, url);
          }

          set({
            isOpenModal: true,
            foodValue: prevItemState?.foodValue || false,
            openItem: prevItem,
            typeModal: prevItemState?.typeModal || 'start',
            openItemStack: stack.slice(0, -1),
          });

          return;
        }

        let state = {},
          title = '',
          url = updateRouteQuery(
            window.location.pathname +
              window.location.search +
              window.location.hash,
            'item',
            null
          );

        window.history.pushState(state, title, url);

        set({
          isOpenModal: false,
          foodValue: false,
          openItem: null,
          openItemStack: [],
        });
      },

      // навигация между модальными окнами товара
      navigate: (typeModal) => {
        if (typeModal === 'value') {
          set({ typeModal, foodValue: true });
        } else {
          set({ typeModal, foodValue: false });
        }
      },

      // навигация между модальными окнами товара открытыми в модалке сета
      navigate_dop: (typeModal_dop) => {
        if (typeModal_dop === 'value') {
          set({ typeModal_dop, foodValue: true });
        } else {
          set({ typeModal_dop, foodValue: false });
        }
      },

      // закрытие БЖУ/Cета товара
      closeTypeModal: (event) => {
        if ((get().openItemStack || []).length > 0) {
          return;
        }

        // target иногда может быть Text node
        const raw = event?.target;
        const target = raw?.nodeType === 3 ? raw.parentElement : raw;

        // 👇 если клик был внутри левой таблицы (FirstItem) — НИЧЕГО не делаем
        if (target?.closest?.('.FirstItem')) {
          return;
        }

        // твои старые исключения оставляем
        if (
          target?.classList?.contains('first_text') ||
          !target?.classList?.value ||
          target?.classList?.contains('MuiDialog-container') ||
          target?.classList?.contains('minus') ||
          target?.classList?.contains('plus') ||
          target?.classList?.contains('ItemName') ||
          target?.classList?.contains('ItemDesk')
        ) {
          return;
        }

        get().navigate('start');
      },

      // закрытие БЖУ/Cета товара при открытии в сете товара
      closeTypeModal_dop: (event) => {
        if (
          event.target.classList.contains('first_text') ||
          !event.target.classList.value ||
          event.target.classList.contains('MuiDialog-container') ||
          event.target.classList.contains('minus') ||
          event.target.classList.contains('plus')
        ) {
          return;
        } else {
          get().navigate_dop('start');
        }
      },

      // открытие/закрытие модального окна баннер на главное странице
      setActiveBanner: (active, banner, swiper) => {
        let new_banner = { ...banner };

        const all_items = useCartStore.getState().allItems;
        //const all_items = items;

        if (banner) {
          if (new_banner?.info && Object.keys(new_banner?.info).length > 0) {
            //скидка
            if (parseInt(new_banner.info.promo_action) == 1) {
            }

            //добавляет товар
            if (parseInt(new_banner.info.promo_action) == 2) {
              new_banner.info.items_add.map((item, key) => {
                let find_item = all_items?.find(
                  (f_item) => parseInt(f_item.id) == parseInt(item.item_id)
                );

                new_banner.info.items_add[key]['img_app'] = find_item?.img_app;
                new_banner.info.items_add[key]['price'] = find_item?.price;
              });

              set({
                openBannerItems: new_banner.info.items_add,
              });
            }

            //товар за цену
            if (parseInt(new_banner.info.promo_action) == 3) {
              new_banner.info.items_on_price.map((item, key) => {
                let find_item = all_items?.find(
                  (f_item) => parseInt(f_item.id) == parseInt(item.id)
                );

                new_banner.info.items_on_price[key]['img_app'] =
                  find_item?.img_app;
                new_banner.info.items_on_price[key]['price'] = find_item?.price;
              });

              set({
                openBannerItems: new_banner.info.items_on_price,
              });
            }

            set({
              typePromo: new_banner.info.promo_action,
            });
          } else {
            new_banner?.item?.map((item, key) => {
              let find_item = all_items?.find(
                (f_item) => parseInt(f_item.id) == parseInt(item.item_id)
              );

              if (find_item) {
                new_banner.item[key] = find_item;
              }
            });

            set({
              openBannerItems: new_banner?.item ?? [],
              typePromo: 0,
            });
          }

          useProfileStore
            .getState()
            .saveUserActions('open_banner_home', new_banner?.name);

          set({
            banner: new_banner,
          });
        }

        if (swiper) set({ swiper });

        const currentSwiper = swiper ?? get().swiper;

        if (active) {
          currentSwiper?.autoplay?.stop?.();
        } else {
          currentSwiper?.autoplay?.start?.();
        }

        set({
          activeSlider: !active,
          openModalBanner: active,
        });
      },

      dataForActia: (banner) => {
        let new_banner = { ...banner };

        const all_items = useCartStore.getState().allItems;

        let openBannerItems = [];
        let typePromo = 0;

        if (banner) {
          if (new_banner?.info && Object.keys(new_banner?.info).length > 0) {
            //скидка
            if (parseInt(new_banner.info.promo_action) == 1) {
            }

            //добавляет товар
            if (parseInt(new_banner.info.promo_action) == 2) {
              const itemsAdd = Array.isArray(new_banner.info.items_add)
                ? new_banner.info.items_add.map((item) => {
                    const find_item = all_items?.find(
                      (f_item) => parseInt(f_item.id) == parseInt(item.item_id)
                    );

                    return {
                      ...item,
                      img_app: find_item?.img_app ?? item?.img_app,
                    };
                  })
                : [];

              new_banner.info = { ...new_banner.info, items_add: itemsAdd };
              openBannerItems = itemsAdd;
            }

            //товар за цену
            if (parseInt(new_banner.info.promo_action) == 3) {
              const itemsOnPrice = Array.isArray(new_banner.info.items_on_price)
                ? new_banner.info.items_on_price.map((item) => {
                    const find_item = all_items?.find(
                      (f_item) => parseInt(f_item.id) == parseInt(item.id)
                    );

                    return {
                      ...item,
                      img_app: find_item?.img_app ?? item?.img_app,
                    };
                  })
                : [];

              new_banner.info = {
                ...new_banner.info,
                items_on_price: itemsOnPrice,
              };
              openBannerItems = itemsOnPrice;
            }

            typePromo = new_banner.info.promo_action;
          } else {
            const bannerItems = Array.isArray(new_banner?.item)
              ? new_banner.item.map((item) => {
                  const find_item = all_items?.find(
                    (f_item) => parseInt(f_item.id) == parseInt(item.item_id)
                  );

                  return find_item ?? item;
                })
              : [];

            new_banner.item = bannerItems;
            typePromo = 0;
            openBannerItems = bannerItems;
          }

          return {
            banner: new_banner,
            typePromo,
            openBannerItems,
          };
        }
      },
    }),
    shallow
  )
);

// Смена аккаунта/города инвалидирует ответы уже отправленных запросов.
useHeaderStoreNew.subscribe((state, previous) => {
  if (state.token === previous.token || !previous.token) return;
  useCartStore.getState().cancelCardPayment();
  useCartStore.getState().resetCardPreflight();
  useCartStore.setState({ cardEmbeddedContext: null, cardHostedContext: null });
  useCartStore.getState().resetPaidConfirmation();
  clearPendingSbpOrder();
  useCartStore.setState({ pendingSbpOrder: null });
  useProfileStore.getState().clearOrderList();
});
useCitiesStore.subscribe((state, previous) => {
  if (state.thisCity === previous.thisCity) return;
  useCartStore.getState().cancelCardPayment();
  useCartStore.getState().resetCardPreflight();
  useCartStore.getState().pausePaidConfirmation();
  useProfileStore.getState().clearOrderList();
});

useCartStore.subscribe((state, previous) => {
  if (
    state.paidConfirmationState === previous.paidConfirmationState ||
    !['confirmed', 'canceled'].includes(state.paidConfirmationState)
  )
    return;
  const token = useHeaderStoreNew.getState().token;
  const request = readCardCheckoutRequest(token);
  if (
    request?.reference &&
    request.reference.orderId === state.pendingPaidOrder?.orderId &&
    request.reference.pointId === state.pendingPaidOrder?.pointId
  )
    clearCardCheckoutRequest(token);
});
