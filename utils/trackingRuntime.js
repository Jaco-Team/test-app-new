import { getLocalStorageItem, setLocalStorageItem } from './browserStorage';
import {
  flushConsentEvents,
  getCookieConsent,
  isConsentAllowed,
  queueConsentEvent,
} from './cookieConsent';

export const MAIN_COUNTER = 47085879;
export const CITY_COUNTERS = { samara: 100325084, togliatti: 100601350 };
const MAIL_COUNTERS = { samara: [3588691, 3621394], togliatti: [3321706, 3637103, 3646239] };
const BOTH = ['analytics', 'advertising'];

const scripts = new Map();
const initializedCounters = new Set();
let lastConsent;
let reloading = false;
let privateOnEntry;
const activeCategories = new Set();
const deliveredPurchases = new Set();

// Вызывается внутри разрешённой отправки. Память документа обеспечивает
// дедупликацию и в браузере без доступа к localStorage.
export function deliverPurchaseOnce(prefix, orderId, deliver) {
  const key = orderId ? prefix + orderId : null;
  if (key && (deliveredPurchases.has(key) || getLocalStorageItem(key))) return;
  deliver();
  if (key) {
    deliveredPurchases.add(key);
    setLocalStorageItem(key, 'sent');
  }
}

export function markTrackingSdk(category) {
  for (const name of Array.isArray(category) ? category : [category]) activeCategories.add(name);
}

function configuration() {
  return typeof document === 'undefined' ? {} : document.documentElement?.dataset || {};
}

// Оплата, callback авторизации и QR-отзывы содержат одноразовые или многоразовые токены.
export function isPrivateTrackingUrl(raw) {
  try {
    const url = new URL(raw, window.location.origin);
    const parameters = [...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()];
    return /^\/feedback(?:\/|$)|\/only_pay_page(?:\/|$)|^\/yaauth(?:\/|$)/i.test(url.pathname)
      || parameters.some(key => /^(?:token|code|phone|number|email|sig|access_token|confirmation_token)$/i.test(key));
  } catch {
    return true;
  }
}

// SDK слушают history, а Вебвизор наблюдает DOM. Пересечение границы выполняем
// в отдельном документе, чтобы у прежних наблюдателей не было доступа к оплате/QR.
export function installPrivateRouteGuard(router) {
  const privateDocument = privateOnEntry ?? isPrivateTrackingUrl(window.location.href);
  const crossesBoundary = url => isPrivateTrackingUrl(url) !== privateDocument;
  const hardNavigate = ({ as }) => {
    if (!crossesBoundary(as)) return true;
    window.location.replace(as);
    return false;
  };
  const beforeHistoryChange = (as, options) => {
    if (!crossesBoundary(as)) return;
    window.location.assign(as);
    const error = Object.assign(new Error('Переход в отдельный документ'), { cancelled: true });
    router.events.emit('routeChangeError', error, as, options);
    throw error;
  };
  // Для ссылок не запускаем даже клиентскую загрузку данных закрытого маршрута.
  const followLink = event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target?.closest?.('a[href]');
    if (!link || link.download || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin === window.location.origin && crossesBoundary(url.href)) {
      event.preventDefault();
      event.stopPropagation();
      window.location.assign(url.href);
    }
  };
  router.beforePopState(hardNavigate);
  router.events.on('beforeHistoryChange', beforeHistoryChange);
  document.addEventListener('click', followLink, true);
  return () => {
    router.beforePopState(() => true);
    router.events.off('beforeHistoryChange', beforeHistoryChange);
    document.removeEventListener('click', followLink, true);
  };
}

export function safeTrackingUrl(raw) {
  if (!raw || typeof window === 'undefined') return '';
  try {
    const url = new URL(raw, window.location.origin);
    if (!['https:', 'http:'].includes(url.protocol)) return '';
    if (url.origin !== window.location.origin) return url.origin;
    if (isPrivateTrackingUrl(url.href)) return '';
    return url.pathname;
  } catch {
    return '';
  }
}

export function trackingOnPage() {
  if (typeof window === 'undefined') return false;
  const privateNow = isPrivateTrackingUrl(window.location.href);
  if (privateOnEntry === undefined) privateOnEntry = privateNow;
  return !privateOnEntry && !privateNow;
}

function loadScript(id, src, attributes = {}, onLoad) {
  if (scripts.has(id)) return scripts.get(id);
  const script = document.createElement('script');
  const entry = { ready: false, failed: false };
  scripts.set(id, entry);
  script.id = id;
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  for (const [key, value] of Object.entries(attributes)) {
    if (value) script.setAttribute(key, value);
  }
  script.onload = () => {
    entry.ready = true;
    if (!reloading && trackingOnPage()) {
      onLoad?.();
      flushConsentEvents();
    }
  };
  script.onerror = () => {
    entry.failed = true;
    flushConsentEvents();
  };
  script.src = src;
  document.head.appendChild(script);
  return entry;
}

function queueDelivery(category, destination, deliver) {
  if (!trackingOnPage() || reloading) return;
  queueConsentEvent(category, () => {
    if (reloading || !trackingOnPage()) return;
    return deliver();
  }, destination);
}

function analyticsOnlyIds() {
  return (configuration().ymAnalyticsCounters || '').split(',')
    .map(id => Number(id.trim())).filter(id => Number.isSafeInteger(id) && id > 0);
}

export function requireMetricaConsent(id) {
  return analyticsOnlyIds().includes(id) ? 'analytics' : BOTH;
}

export function getMetricaCounters(city, all = false) {
  return [...new Set([
    MAIN_COUNTER,
    ...(all ? Object.values(CITY_COUNTERS) : [CITY_COUNTERS[city]]),
    ...analyticsOnlyIds().filter(id => !Object.values(CITY_COUNTERS).includes(id)),
  ].filter(Boolean))];
}

function prepareCounter(id) {
  markTrackingSdk(requireMetricaConsent(id));
  const script = loadScript('jaco-metrica', 'https://mc.yandex.ru/metrika/tag.js');
  if (script.failed) return null;
  if (!initializedCounters.has(id)) {
    initializedCounters.add(id);
    const separate = requireMetricaConsent(id) === 'analytics';
    const layer = 'jacoEcommerce' + id;
    window[layer] = [];
    window.ym(id, 'init', {
      defer: true,
      clickmap: !separate,
      trackLinks: !separate,
      accurateTrackBounce: !separate,
      webvisor: !separate && id === MAIN_COUNTER,
      ecommerce: layer,
    });
  }
  return script.ready;
}

function installMetricaCommand() {
  if (window.ym) return;
  const ym = function () { (ym.a || (ym.a = [])).push(arguments); };
  ym.l = Date.now();
  window.ym = ym;
}

export function queueMetrica(id, deliver) {
  queueDelivery(requireMetricaConsent(id), 'ym-' + id, () => {
    installMetricaCommand();
    const ready = prepareCounter(id);
    if (ready === true) { deliver(id); return; }
    if (ready === false) return false;
  });
}

export function queueUmami(deliver) {
  if (!configuration().umamiWebsiteId) return;
  queueDelivery('analytics', 'umami', () => {
    const script = scripts.get('jaco-umami');
    if (script?.failed) return;
    if (!window.umami?.track) return false;
    deliver(window.umami);
  });
}

function queueAdvertisingSdk(id, deliver) {
  queueDelivery('advertising', id, () => {
    const script = scripts.get(id);
    if (script?.failed) return;
    if (!script?.ready) return false;
    deliver();
  });
}

export function telegramConversion(orderId) {
  queueAdvertisingSdk('jaco-telegram', () => deliverPurchaseOnce('telegram_purchase_', orderId, () => {
    window.tgp?.('event', 'HbWMUPHc-UVXQB2SU');
  }));
}

export function topMailGoal(goal, city, value, params, orderId) {
  const id = { samara: 3621394, togliatti: 3637103 }[city];
  if (!id) return;
  queueAdvertisingSdk('jaco-topmail', () => deliverPurchaseOnce('tmr_purchase_', orderId, () => {
    window._tmr?.push({ type: 'reachGoal', id, goal, value, params });
  }));
}

export function advertisingPageView(path, city, referrer) {
  if (!path) return;
  const started = Date.now();
  for (const id of MAIL_COUNTERS[city] || []) {
    queueAdvertisingSdk('jaco-topmail', () => window._tmr?.push({ type: 'pageView', id, url: path, referrer, start: started }));
  }
  // VK.Retargeting.Hit() всегда читает текущий URL. Пикселю передаём снимок
  // исходной страницы, чтобы отложенное событие не приписывалось следующему экрану.
  const original = new URL(path, window.location.origin).href;
  queueDelivery('advertising', 'vk-retargeting', () => {
    const pixel = new Image();
    pixel.referrerPolicy = 'no-referrer';
    const url = new URL('https://vk.com/rtrg');
    url.searchParams.set('p', 'VK-RTRG-409134-7MvqQ');
    url.searchParams.set('metatag_url', original);
    pixel.src = url.href;
  });
}

export function syncTrackingRuntime() {
  if (typeof window === 'undefined' || reloading) return;
  const consent = getCookieConsent();
  const reduced = [...activeCategories].some(name => lastConsent?.[name] && !consent?.[name]);
  lastConsent = consent;
  if (reduced) {
    reloading = true;
    for (const id of initializedCounters) {
      window['disableYaCounter' + id] = true;
      window.ym?.(id, 'destruct');
    }
    window.location.reload();
    return;
  }
  if (!trackingOnPage()) return;
  const config = configuration();
  if (consent?.analytics && config.umamiWebsiteId) {
    markTrackingSdk('analytics');
    loadScript('jaco-umami', '/_e/script.js', {
      'data-auto-track': 'false',
      'data-website-id': config.umamiWebsiteId,
      'data-domains': config.umamiDomains,
      'data-host-url': '/_e',
      'data-before-send': '__jacoUmamiBeforeSend',
    });
  }
  if (!consent?.advertising) return;
  markTrackingSdk('advertising');
  window._tmr ||= [];
  loadScript('jaco-topmail', 'https://top-fwz1.mail.ru/js/code.js');
  if (!window.tgp) {
    const tgp = function () { tgp.run ? tgp.run.apply(tgp, arguments) : tgp.queue.push(arguments); };
    tgp.queue = [];
    window.tgp = tgp;
    tgp('init', 'HbWMUPHc');
  }
  loadScript('jaco-telegram', 'https://telegram.org/js/pixel.js');
}
