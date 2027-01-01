import { analyticsUrl } from './analyticsUrl';
import {
  isIsolatedSite,
  isTrackingRestrictedPage,
} from '@/site/shared/routing/tracking';
import {
  getSessionStorageItem,
  removeSessionStorageItem,
  setSessionStorageItem,
} from '@/site/shared/lib/browserStorage';

// Self-hosted Umami (support-сервисы Chef). Трекер отдаётся с домена сайта
// (nginx /_e/ → stats.jacochef.ru) и подключается в pages/_document.tsx, когда
// в runtime задан UMAMI_WEBSITE_ID. Distinct id сессии — vid из proxy.ts: по нему
// Chef (End_analytics, «Маркетинг») склеивает визиты Umami, visits и заказы.

export const UMAMI_PATH = '/_e';
export const UMAMI_BEFORE_SEND = '__jacoUmamiBeforeSend';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Поля событий, которые не уходят в аналитику ни под каким именем.
const PRIVATE_FIELDS = new Set([
  'phone',
  'number',
  'name',
  'email',
  'address',
  'street',
  'home',
  'kv',
  'token',
  'access_token',
  'refresh_token',
  'reset_token',
  'password',
  'pwd',
  'sig',
  'user_id',
  'comment',
  'text',
]);
const MAX_FIELDS = 20;
const MAX_STRING = 200;

// Выполняется до загрузки трекера и React; не должен иметь зависимостей.
function installUmamiBeforeSend(
  name: typeof UMAMI_BEFORE_SEND,
  strip: typeof analyticsUrl,
  restrictedPage: typeof isTrackingRestrictedPage
) {
  const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function visitorId() {
    let value = '';
    try {
      const cookie = typeof document.cookie === 'string' ? document.cookie : '';
      const match = cookie.match(/(?:^|;\s*)vid=([^;]+)/);
      value = match ? decodeURIComponent(match[1]) : '';
    } catch {
      return '';
    }
    return UUID.test(value) ? value.toLowerCase() : '';
  }

  window[name] = function (_type, payload) {
    if (
      restrictedPage(window.location?.pathname) ||
      restrictedPage(payload.url)
    )
      return null;
    const next: Record<string, unknown> = {};
    for (const key in payload) next[key] = payload[key];
    if (payload.url) next.url = strip(payload.url, window.location.origin);
    if (payload.referrer)
      next.referrer = strip(payload.referrer, window.location.origin);
    const vid = visitorId();
    if (vid) next.id = vid;
    return next;
  };
}

export const umamiBeforeSendScript = `(${installUmamiBeforeSend.toString()})(${JSON.stringify(UMAMI_BEFORE_SEND)}, ${analyticsUrl.toString()}, ${isTrackingRestrictedPage.toString()});`;

export function readCookie(name: string) {
  if (typeof document === 'undefined') return '';
  try {
    const cookie = typeof document.cookie === 'string' ? document.cookie : '';
    const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
    return match ? decodeURIComponent(match[1]) : '';
  } catch {
    return '';
  }
}

/** vid/sid визита для заказа: laravel-api-site пишет их в site_order_visits. */
export function getVisitIds() {
  const ids: { vid?: string; sid?: string } = {};
  for (const key of ['vid', 'sid'] as const) {
    const value = readCookie(key);
    if (UUID_RE.test(value)) ids[key] = value.toLowerCase();
  }
  return ids;
}

export function umamiEventData(params: unknown) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    return undefined;
  }
  const data: Record<string, string | boolean | number> = {};
  let count = 0;
  for (const [key, value] of Object.entries(params)) {
    if (count >= MAX_FIELDS) break;
    if (PRIVATE_FIELDS.has(key.toLowerCase())) continue;
    if (typeof value === 'number' && Number.isFinite(value)) data[key] = value;
    else if (typeof value === 'boolean') data[key] = value;
    else if (typeof value === 'string' && value !== '') {
      data[key] = value.slice(0, MAX_STRING);
    } else continue;
    count++;
  }
  return count ? data : undefined;
}

/** Событие Umami; без трекера (не задан id, блокировщик) — ничего не делает. */
export function trackUmami(
  name: string,
  params?: unknown,
  {
    onTrackerLoad = true,
    onceKey,
  }: { onTrackerLoad?: boolean; onceKey?: string } = {}
) {
  if (typeof window === 'undefined' || isIsolatedSite() || !name) return;
  const send = () => {
    try {
      if (
        isTrackingRestrictedPage(window.location?.pathname) ||
        typeof window.umami?.track !== 'function'
      )
        return;
      if (onceKey && getSessionStorageItem(onceKey)) return;
      const delivery = window.umami.track(
        String(name).slice(0, 50),
        umamiEventData(params)
      );
      if (onceKey) setSessionStorageItem(onceKey, '1');
      delivery?.catch?.(() => {
        if (onceKey) removeSessionStorageItem(onceKey);
      });
    } catch {
      // Аналитика не должна влиять на заказ.
    }
  };
  try {
    if (
      onTrackerLoad &&
      !window.umami?.track &&
      typeof document !== 'undefined'
    ) {
      document
        .querySelector?.(`script[data-before-send="${UMAMI_BEFORE_SEND}"]`)
        ?.addEventListener('load', send, { once: true });
    } else {
      send();
    }
  } catch {}
}
