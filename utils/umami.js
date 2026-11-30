// Собственный путь nginx к Umami. Скрипт включается по runtime-настройкам сайта.
import { isConsentAllowed } from './cookieConsent';
import { deliverPurchaseOnce, queueUmami, safeTrackingUrl, trackingOnPage } from './trackingRuntime';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_FIELDS = new Set([
  'item_id', 'id', 'order_id', 'price', 'revenue', 'quantity', 'product_id',
  'tovar', 'category', 'city', 'platform', 'view', 'tag', 'akcia_name',
  'action', 'ok', 'authorized', 'type_pay', 'typeOrder', 'screen', 'outcome', 'method', 'step',
  'flow', 'request_type', 'result', 'error_code', 'status', 'state',
  'host', 'reason', 'source', 'module', 'requestType', 'code', 'resourceTag',
  'connection', 'online', 'is_set', 'location', 'document', 'channel',
]);

function readCookie(name) {
  try {
    const cookie = typeof document.cookie === 'string' ? document.cookie : '';
    const match = cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[1]) : '';
  } catch {
    return '';
  }
}

export function getVisitIds() {
  const ids = {};
  if (!isConsentAllowed('analytics')) return ids;
  for (const key of ['vid', 'sid']) {
    const value = readCookie(key);
    if (UUID_RE.test(value)) ids[key] = value.toLowerCase();
  }
  return ids;
}

// Выбираем разрешённые поля до постановки в очередь, включая события других получателей.
export function umamiEventData(params) {
  if (!params || typeof params !== 'object') return undefined;
  const data = {};
  for (const [key, value] of Object.entries(params)) {
    if (!PUBLIC_FIELDS.has(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value)) data[key] = value;
    if (typeof value === 'boolean') data[key] = value;
    if (typeof value === 'string' && value) data[key] = value.slice(0, 200);
  }
  return Object.keys(data).length ? data : undefined;
}

export function installUmamiBeforeSend() {
  window.__jacoUmamiBeforeSend = (_type, payload) => {
    if (!isConsentAllowed('analytics') || !trackingOnPage()) return false;
    const next = {
      ...payload,
      url: safeTrackingUrl(payload.url),
      referrer: safeTrackingUrl(payload.referrer),
    };
    const { vid } = getVisitIds();
    if (vid) next.id = vid;
    return next;
  };
}

function trackPayload(fields, orderId) {
  const timestamp = Math.floor(Date.now() / 1000);
  queueUmami(umami => deliverPurchaseOnce('umami_purchase_', orderId, () => {
    umami.track(defaults => ({ ...defaults, ...fields, timestamp }));
  }));
}

export function trackUmami(name, params, orderId) {
  if (typeof window === 'undefined' || !name) return;
  trackPayload({
    name: String(name).slice(0, 50),
    data: umamiEventData(params),
    url: safeTrackingUrl(window.location.href),
    referrer: safeTrackingUrl(document.referrer),
    title: '',
  }, orderId);
}

export function trackUmamiPageView(url, referrer) {
  trackPayload({ url, referrer, title: '' });
}
