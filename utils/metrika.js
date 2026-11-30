import { useCitiesStore, useHeaderStoreNew, useProfileStore } from '@/components/store.js';
import { getLocalStorageItem } from './browserStorage';
import { isConsentAllowed } from './cookieConsent';
import { trackUmami, trackUmamiPageView, umamiEventData } from './umami';
import {
  advertisingPageView, deliverPurchaseOnce, getMetricaCounters, MAIN_COUNTER, queueMetrica,
  requireMetricaConsent, safeTrackingUrl, telegramConversion, topMailGoal,
} from './trackingRuntime';

function normalizeMoney(value) {
  const numeric = String(value ?? '').replace(/\s+/g, '').replace(',', '.');
  if (!numeric) return undefined;
  const number = Number(numeric);
  return Number.isFinite(number) ? number : undefined;
}

function normalizeId(value) {
  return value == null ? '' : String(value).trim();
}

function isObj(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cityAtEvent() {
  if (typeof window === 'undefined') return '';
  return window.location.pathname.split('/')[1] || useCitiesStore.getState().thisCity;
}

function goals(goal, mainParams, cityParams, { mainOnly = false, all = false, callback } = {}) {
  if (!goal || typeof window === 'undefined') return;
  const city = cityAtEvent();
  const path = safeTrackingUrl(window.location.href);
  const main = umamiEventData(mainParams);
  const regional = cityParams ? umamiEventData(cityParams) : main;
  trackUmami(goal, main);
  const ids = getMetricaCounters(mainOnly ? null : city, all);
  for (const id of ids) {
    const data = { ...(id === MAIN_COUNTER ? main : regional), page: path };
    queueMetrica(id, () => window.ym(id, 'reachGoal', goal, data, callback));
  }
}

export function hitAll(url, options = {}) {
  if (typeof window === 'undefined') return;
  const path = safeTrackingUrl(url);
  if (!path) return;
  const city = path.split('/')[1];
  const referrer = safeTrackingUrl(options.referer);
  trackUmamiPageView(path, referrer);
  advertisingPageView(path, city, referrer);
  for (const id of getMetricaCounters(city)) {
    queueMetrica(id, () => window.ym(id, 'hit', path, { referer: referrer, title: path }));
  }
}

export function reachGoal(goal, params) {
  goals(goal, params);
}

export function reachGoalMain(goal, params, callback) {
  goals(goal, params, null, { mainOnly: true, callback });
}

export function reachGoalAllCounters(goal, params) {
  goals(goal, params, null, { all: true });
}

export function reachGoalSplit(goal, mainParams, cityParams) {
  goals(goal, mainParams, cityParams);
  if (goal === 'add_to_cart') telegramConversion();
}

export function vkTmrReachGoal(goal, options = {}) {
  topMailGoal(goal, options.city || cityAtEvent(), options.value, umamiEventData(options.params));
}

// Используем только поля каталога. Объекты исходной корзины и профиля в очередь не попадают.
function catalogRows(rows) {
  return (Array.isArray(rows) ? rows : []).map(row => {
    const out = {};
    for (const key of ['id', 'name', 'category', 'price', 'quantity', 'position', 'creative', 'list']) {
      const value = row?.[key];
      if (typeof value === 'string') out[key] = value.slice(0, 200);
      if (Number.isFinite(value)) out[key] = value;
    }
    return out;
  });
}

export function trackCommerce({ ecommerce }) {
  if (typeof window === 'undefined' || !ecommerce) return;
  const data = { currencyCode: 'RUB' };
  for (const action of ['add', 'remove', 'detail', 'promoClick', 'promoView', 'impressions', 'click']) {
    const entry = ecommerce[action];
    if (!entry) continue;
    if (Array.isArray(entry)) data[action] = catalogRows(entry);
    else if (entry.products) data[action] = { products: catalogRows(entry.products) };
    else if (entry.promotions) data[action] = { promotions: catalogRows(entry.promotions) };
  }
  for (const id of getMetricaCounters(cityAtEvent())) {
    queueMetrica(id, () => window['jacoEcommerce' + id].push({ ecommerce: data }));
  }
}

export function buildPurchasePayload({ order, items, goalParams = {} }) {
  const orderId = normalizeId(order?.order_id ?? order?.id);
  const revenue = normalizeMoney(order?.sum_order ?? order?.revenue);
  const amount = revenue === undefined ? {} : { revenue };

  const products = (Array.isArray(items) ? items : []).map((item, index) => ({
    id: normalizeId(item?.id ?? index + 1),
    name: item?.name ? String(item.name) : '',
    price: normalizeMoney(item?.price),
    category: item?.category ? String(item.category) : '',
    quantity: normalizeMoney(item?.quantity ?? item?.count),
    position: index,
  }));

  return {
    orderId: orderId || null,
    goalParams: {
      ...(isObj(goalParams) ? goalParams : {}),
      ...(orderId ? { id: orderId, order_id: orderId } : {}),
      ...amount,
    },
    ecommerceData: {
      currencyCode: 'RUB',
      purchase: {
        actionField: {
          ...(orderId ? { id: orderId } : {}),
          ...amount,
        },
        products,
      },
    },
  };
}

export function trackPurchase({ orderId, goalParams, ecommerceData }) {
  if (typeof window === 'undefined') return false;
  const id = normalizeId(orderId || ecommerceData?.purchase?.actionField?.id);
  const params = umamiEventData(goalParams) || {};
  const products = catalogRows(ecommerceData?.purchase?.products);
  const revenue = normalizeMoney(ecommerceData?.purchase?.actionField?.revenue ?? params.revenue);
  const actionField = revenue === undefined ? { id } : { id, revenue };
  const data = {
    currencyCode: 'RUB',
    purchase: { actionField, products },
  };
  const city = cityAtEvent();
  const path = safeTrackingUrl(window.location.href);
  trackUmami('purchase', params, id);
  for (const counter of getMetricaCounters(city)) {
    queueMetrica(counter, () => {
      if (id && getLocalStorageItem('ym_purchase_' + id)?.includes('"sent"')) return;
      deliverPurchaseOnce('ym_purchase_' + counter + '_', id, () => {
        window.ym(counter, 'reachGoal', 'purchase', { ...params, page: path });
        window['jacoEcommerce' + counter].push({ ecommerce: data });
      });
    });
  }
  telegramConversion(id);
  if (city === 'togliatti') topMailGoal('zakaz_oplata', city, undefined, undefined, id);
  return true;
}

export function setUserIdAll(userId) {
  if (!userId || typeof window === 'undefined') return;
  const uid = String(userId);
  // Не сохраняем идентификатор аккаунта в буфере до выбора.
  for (const id of getMetricaCounters(cityAtEvent())) {
    if (!isConsentAllowed(requireMetricaConsent(id))) continue;
    queueMetrica(id, () => {
      if (useHeaderStoreNew.getState().isAuth !== 'auth' || String(useProfileStore.getState().userInfo?.id || '') !== uid) return;
      window.ym(id, 'userParams', { UserID: uid });
      window.ym(id, 'setUserID', uid);
    });
  }
}

export function requestMetricaClientId(onClientId) {
  queueMetrica(MAIN_COUNTER, () => window.ym(MAIN_COUNTER, 'getClientID', id => {
    if (isConsentAllowed(requireMetricaConsent(MAIN_COUNTER))) onClientId(id);
  }));
}
