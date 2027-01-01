import {
  getSessionStorageItem,
  removeSessionStorageItem,
  setSessionStorageItem,
} from '../lib/browserStorage';

const CDN_BUCKETS = new Map([
  ['mainimg.jacofood.ru', 'site-img'],
  ['topimg.jacofood.ru', 'site-home-img'],
]);
const COOLDOWN_MS = 5 * 60_000;
type RouteState = {
  until: number;
  probe: string | null;
  firstFailure: { photo: string; at: number } | null;
};
const routes = new Map<string, RouteState>();
const reportedReasons = new Set<string>();
type FallbackListener = (host: string, reason: string) => boolean;
let report: FallbackListener | undefined;

// Только приложение подключает аналитику. В Storybook обработчика нет.
export function setCdnFallbackListener(listener: FallbackListener) {
  report = listener;
}

function parseCdnUrl(src: string) {
  try {
    const url = new URL(src);
    if (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      CDN_BUCKETS.has(url.hostname)
    ) {
      return url;
    }
  } catch {
    // Локальные картинки и заглушки загружаются как обычно.
  }
  return null;
}

export function getCdnHostname(src: string) {
  return parseCdnUrl(src)?.hostname ?? null;
}

export function getStorageImageUrl(src: string) {
  const url = parseCdnUrl(src);
  if (!url) return null;
  return `https://storage.yandexcloud.net/${CDN_BUCKETS.get(url.hostname)}${url.pathname}${url.search}${url.hash}`;
}

const storageKey = (host: string) => `jaco.image-cdn.until.${host}`;

function getRouteState(host: string) {
  let state = routes.get(host);
  if (!state) {
    const until = Number(getSessionStorageItem(storageKey(host)));
    state = {
      until: Number.isFinite(until) ? until : 0,
      probe: null,
      firstFailure: null,
    };
    routes.set(host, state);
  }
  return state;
}

function rememberFallback(host: string, state: RouteState) {
  state.until = Date.now() + COOLDOWN_MS;
  state.probe = null;
  state.firstFailure = null;
  setSessionStorageItem(storageKey(host), String(state.until));
}

export function isCdnFallbackPreferred(host: string) {
  return CDN_BUCKETS.has(host) && getRouteState(host).until > 0;
}

export function chooseCdnRoute(host: string, identity: string) {
  if (!isCdnFallbackPreferred(host)) return 'direct';
  const state = getRouteState(host);
  if (Date.now() < state.until || state.probe !== null) return 'fallback';
  // После истечения срока только одна видимая картинка проверяет CDN.
  state.probe = identity;
  return 'probe';
}

export function releaseCdnProbe(host: string, identity: string) {
  const state = routes.get(host);
  if (state && state.probe === identity) state.probe = null;
}

export function confirmCdnDirect(
  host: string,
  identity: string,
  route: string
) {
  const state = routes.get(host);
  if (!state) return;
  if (route === 'probe' && state.probe === identity) {
    state.until = 0;
    state.probe = null;
    removeSessionStorageItem(storageKey(host));
  }
  if (!state.until) state.firstFailure = null;
}

export function confirmCdnFallback(
  host: string,
  identity: string,
  route: string
) {
  if (!CDN_BUCKETS.has(host) || (route !== 'direct' && route !== 'probe'))
    return;
  const state = getRouteState(host);
  if (route === 'probe' && state.probe === identity) {
    rememberFallback(host, state);
    return;
  }
  if (state.until) return;
  // Миниатюра, карточка и крупный вариант одного фото дают одно подтверждение.
  const photo = identity
    .split(/[?#]/, 1)[0]
    .replace(/_\d+x\d+\.(?:jpe?g|webp|png)$/i, '');
  const previous = state.firstFailure;
  if (
    previous &&
    previous.photo !== photo &&
    Date.now() - previous.at < COOLDOWN_MS
  ) {
    rememberFallback(host, state);
  } else {
    state.firstFailure = { photo, at: Date.now() };
  }
}

export function reportCdnFallback(host: string, reason: string) {
  // Доля затронутых визитов в Umami, без события на каждую карточку каталога.
  const key = `${host}/${reason}`;
  if (reportedReasons.has(key) || !report?.(host, reason)) return;
  reportedReasons.add(key);
}
