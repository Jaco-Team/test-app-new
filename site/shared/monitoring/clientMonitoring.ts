import type { Event as SentryEvent } from '@sentry/nextjs';
import type { DiagnosticException } from './sentryPrivacy';

type ResourceTarget = Partial<
  Pick<Element, 'tagName' | 'id' | 'className' | 'getAttribute' | 'baseURI'>
> & {
  currentSrc?: string;
  src?: string;
  href?: string | SVGAnimatedString;
  rel?: string;
  type?: string;
  crossOrigin?: string;
  referrerPolicy?: string;
  integrity?: string;
  fetchPriority?: string;
  async?: boolean;
  defer?: boolean;
  nonce?: string;
};
type MonitoringClient = Pick<
  typeof import('@sentry/nextjs'),
  'addBreadcrumb' | 'captureException' | 'captureMessage'
>;

function getNavigatorConnection() {
  if (typeof navigator === 'undefined') {
    return null;
  }

  return (
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection ||
    null
  );
}

function getErrorText(value: unknown) {
  if (!value) {
    return '';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (value instanceof Error) {
    return `${value.name || 'Error'}: ${value.message || ''}`;
  }

  if (typeof value === 'object') {
    if ('message' in value && typeof value.message === 'string') {
      return value.message;
    }

    if ('reason' in value && typeof value.reason === 'string') {
      return value.reason;
    }
  }

  return String(value);
}

function normalizeResourceUrl(resourceUrl: string) {
  if (!resourceUrl) {
    return '';
  }

  try {
    const normalized = new URL(resourceUrl, window.location.origin);
    normalized.search = '';
    normalized.hash = '';
    return normalized.toString();
  } catch {
    return String(resourceUrl).split('?')[0];
  }
}

function truncateTelemetryValue(value: unknown, maxLength = 500) {
  if (value === null || value === undefined) {
    return null;
  }

  return String(value).slice(0, maxLength);
}

function getElementSelector(target: ResourceTarget) {
  if (!target) {
    return null;
  }

  const tagName =
    typeof target.tagName === 'string'
      ? target.tagName.toLowerCase()
      : 'resource';
  const idPart = target.id ? `#${target.id}` : '';
  const classPart =
    typeof target.className === 'string' && target.className.trim()
      ? `.${target.className.trim().split(/\s+/).slice(0, 3).join('.')}`
      : '';

  return truncateTelemetryValue(`${tagName}${idPart}${classPart}`, 240);
}

function getResourceDebugContext(
  target: ResourceTarget,
  rawResourceUrl: string,
  normalizedResourceUrl: string
) {
  const pageUrl = typeof window !== 'undefined' ? window.location.href : '';
  const pagePath =
    typeof window !== 'undefined' ? window.location.pathname : '';
  const pageHost = typeof window !== 'undefined' ? window.location.host : '';

  let resourceHost = null;
  let resourcePath = null;
  let resourceProtocol = null;
  let resourceOrigin = null;
  let resourceScope = 'unknown';

  try {
    const parsed = new URL(normalizedResourceUrl, window.location.origin);
    resourceHost = parsed.host || null;
    resourcePath = parsed.pathname || null;
    resourceProtocol = parsed.protocol || null;
    resourceOrigin = parsed.origin || null;
    resourceScope =
      parsed.origin === window.location.origin ? 'first_party' : 'third_party';
  } catch {
    resourceScope = 'unknown';
  }

  return {
    pageUrl: truncateTelemetryValue(pageUrl, 700),
    pagePath: truncateTelemetryValue(pagePath, 260),
    pageHost: truncateTelemetryValue(pageHost, 260),
    documentReferrer: truncateTelemetryValue(
      typeof document !== 'undefined' ? document.referrer : '',
      700
    ),
    documentReadyState: truncateTelemetryValue(
      typeof document !== 'undefined' ? document.readyState : '',
      80
    ),
    resourceUrl: truncateTelemetryValue(normalizedResourceUrl, 700),
    rawResourceUrl: truncateTelemetryValue(rawResourceUrl, 700),
    resourceHost: truncateTelemetryValue(resourceHost, 260),
    resourcePath: truncateTelemetryValue(resourcePath, 500),
    resourceProtocol: truncateTelemetryValue(resourceProtocol, 80),
    resourceOrigin: truncateTelemetryValue(resourceOrigin, 260),
    resourceScope,
    elementSelector: getElementSelector(target),
    elementBaseURI: truncateTelemetryValue(target?.baseURI, 700),
    elementType: truncateTelemetryValue(target?.type, 120),
    elementRel: truncateTelemetryValue(target?.rel, 120),
    elementCrossOrigin: truncateTelemetryValue(target?.crossOrigin, 120),
    elementReferrerPolicy: truncateTelemetryValue(target?.referrerPolicy, 120),
    elementIntegrity: truncateTelemetryValue(target?.integrity, 220),
    elementFetchPriority: truncateTelemetryValue(target?.fetchPriority, 120),
    elementAsync: typeof target?.async === 'boolean' ? target.async : null,
    elementDefer: typeof target?.defer === 'boolean' ? target.defer : null,
    elementNoncePresent: Boolean(target?.nonce),
  };
}

export function getTargetResourceUrl(target: ResourceTarget) {
  if (!target) {
    return '';
  }

  if (typeof target.currentSrc === 'string' && target.currentSrc) {
    return target.currentSrc;
  }

  if (typeof target.src === 'string' && target.src) {
    return target.src;
  }

  const href = target.href;
  if (typeof href === 'string' && href) {
    return href;
  }

  // У SVG-элементов (<image>, <use>, <a>) свойство href — объект SVGAnimatedString.
  if (href && typeof href === 'object') {
    if (typeof href.baseVal === 'string' && href.baseVal) {
      return href.baseVal;
    }
    if (typeof href.animVal === 'string' && href.animVal) {
      return href.animVal;
    }
  }

  if (typeof target.getAttribute === 'function') {
    return (
      target.getAttribute('href') ||
      target.getAttribute('xlink:href') ||
      target.getAttribute('src') ||
      ''
    );
  }

  return '';
}

function shouldSkipResourceSentryByTag(tagName: string) {
  return tagName === 'img' || tagName === 'image';
}

const IGNORED_RESOURCE_LOAD_HOST_SUFFIXES = [
  'telegram.org',
  'mc.yandex.ru',
  'mc.yandex.com',
  'abt.s3.yandex.net',
  'ymigms14as.ru',
  'zmstat.com',
];

const IGNORED_RESOURCE_LOAD_URL_PATTERNS = [
  /^(?:chrome|moz|safari-web)-extension:\/\//i,
  /^https?:\/\/(?:[^/]+\.)?telegram\.org\/js\/pixel\.js(?:[?#]|$)/i,
  /^https?:\/\/mc\.yandex\.ru\//i,
  /^https?:\/\/mc\.yandex\.com\//i,
  /^https?:\/\/abt\.s3\.yandex\.net\//i,
  /^https?:\/\/mc\.yandex\.by\//i,
  /^https?:\/\/top-fwz1\.mail\.ru\/js\/(?:code|dyn-goal-config)\.js(?:[?#]|$)/i,
  /^https?:\/\/privacy-cs\.mail\.ru\/static\/sync-loader\.js(?:[?#]|$)/i,
  /^https?:\/\/vk\.com\/js\/api\/openapi\.js(?:[?#]|$)/i,
  /^https?:\/\/(?:[^/]+\.)?ymigms14as\.ru\//i,
  /^https?:\/\/(?:[^/]+\.)?zmstat\.com\//i,
];

function matchesIgnoredResourceHost(resourceHost: unknown) {
  const host = String(resourceHost || '')
    .trim()
    .toLowerCase();

  if (!host) {
    return false;
  }

  return IGNORED_RESOURCE_LOAD_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

export function shouldSkipIgnoredResourceLoadSentry(
  resourceHost: unknown,
  normalizedResourceUrl: unknown
) {
  if (matchesIgnoredResourceHost(resourceHost)) {
    return true;
  }

  const url = String(normalizedResourceUrl || '').trim();

  return IGNORED_RESOURCE_LOAD_URL_PATTERNS.some((pattern) =>
    pattern.test(url)
  );
}

export function isIgnoredResourceLoadError(event: SentryEvent) {
  if (event?.tags?.kind !== 'resource_load_error') {
    return false;
  }

  const resourceHost = event?.tags?.resource_host;
  const resourceUrl = event?.extra?.resourceUrl || event?.extra?.rawResourceUrl;

  return shouldSkipIgnoredResourceLoadSentry(resourceHost, resourceUrl);
}

function shouldSkipResourceLoadSentry(
  resourceHost: string,
  normalizedResourceUrl: string
) {
  return shouldSkipIgnoredResourceLoadSentry(
    resourceHost,
    normalizedResourceUrl
  );
}

function isInvalidResourceUrl(resourceUrl: string) {
  const normalized = String(resourceUrl || '').toLowerCase();

  if (!normalized) {
    return true;
  }

  return /\/(undefined|null)(?:_|\/|\.|$)/i.test(normalized);
}

export const INTERNET_ISSUE_EVENT_NAME = 'jaco:internet-issue';
const INTERNET_ISSUE_DEDUP_WINDOW_MS = 15000;
const CHUNK_SENTRY_DEDUP_WINDOW_MS = 15000;

export function shouldCaptureChunkLoadSentry(
  pagePath = '',
  windowMs = CHUNK_SENTRY_DEDUP_WINDOW_MS
) {
  if (typeof window === 'undefined') {
    return true;
  }

  const key = String(pagePath || window.location?.pathname || 'unknown');
  const now = Date.now();
  const previousTs = window.__JACO_CHUNK_SENTRY_CACHE?.[key] || 0;

  if (previousTs > 0 && now - previousTs < windowMs) {
    return false;
  }

  window.__JACO_CHUNK_SENTRY_CACHE = {
    ...(window.__JACO_CHUNK_SENTRY_CACHE || {}),
    [key]: now,
  };

  return true;
}

export function isCustomSentryMonitoringEnabled() {
  const rawValue = process.env.NEXT_PUBLIC_SENTRY_CUSTOM_MONITORING_ENABLED;

  if (rawValue == null || rawValue === '') {
    return true;
  }

  return ['1', 'true', 'yes', 'on'].includes(String(rawValue).toLowerCase());
}

function normalizeIssueValue(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'string') {
    return value.slice(0, 300);
  }

  return getErrorText(value).slice(0, 300);
}

function getIssueSignature(
  payload: Partial<
    Record<
      | 'type'
      | 'source'
      | 'module'
      | 'status'
      | 'code'
      | 'resourceUrl'
      | 'tagName',
      ReturnType<typeof normalizeIssueValue>
    >
  >
) {
  return [
    payload?.type || 'unknown_type',
    payload?.source || 'unknown_source',
    payload?.module || '',
    payload?.status || '',
    payload?.code || '',
    payload?.resourceUrl || '',
    payload?.tagName || '',
  ].join('|');
}

export function getClientNetworkContext() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {};
  }

  const connection = getNavigatorConnection();

  return {
    online: navigator.onLine,
    effectiveType: connection?.effectiveType || 'unknown',
    downlinkMbps:
      typeof connection?.downlink === 'number' ? connection.downlink : null,
    rttMs: typeof connection?.rtt === 'number' ? connection.rtt : null,
    saveData: Boolean(connection?.saveData),
  };
}

type InternetIssue = {
  type?: string;
  source?: string;
  module?: string;
  requestType?: string;
  status?: number | string;
  code?: string;
  resourceUrl?: string;
  url?: string;
  tagName?: string;
  retryable?: boolean;
  attempt?: number;
  network?: ReturnType<typeof getClientNetworkContext>;
};

export function emitInternetIssue(payload: InternetIssue = {}) {
  if (!isCustomSentryMonitoringEnabled()) {
    return false;
  }

  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const safePayload = {
      type: normalizeIssueValue(payload.type) || 'internet_issue',
      source: normalizeIssueValue(payload.source) || 'unknown',
      module: normalizeIssueValue(payload.module),
      requestType: normalizeIssueValue(payload.requestType),
      status: normalizeIssueValue(payload.status),
      code: normalizeIssueValue(payload.code),
      resourceUrl: normalizeIssueValue(payload.resourceUrl),
      tagName: normalizeIssueValue(payload.tagName),
      retryable:
        typeof payload.retryable === 'boolean' ? payload.retryable : null,
      attempt: normalizeIssueValue(payload.attempt),
      pageUrl: typeof window !== 'undefined' ? window.location.href : null,
      network: payload.network || getClientNetworkContext(),
      ts: Date.now(),
    };

    const signature = getIssueSignature(safePayload);
    const previousTs = window.__JACO_INTERNET_ISSUE_CACHE?.[signature] || 0;

    if (Date.now() - previousTs < INTERNET_ISSUE_DEDUP_WINDOW_MS) {
      return false;
    }

    window.__JACO_INTERNET_ISSUE_CACHE = {
      ...(window.__JACO_INTERNET_ISSUE_CACHE || {}),
      [signature]: Date.now(),
    };

    window.dispatchEvent(
      new CustomEvent(INTERNET_ISSUE_EVENT_NAME, {
        detail: safePayload,
      })
    );

    return true;
  } catch {
    return false;
  }
}

export function isChunkLoadError(value: unknown) {
  const errorText = getErrorText(value).toLowerCase();

  return (
    errorText.includes('chunkloaderror') ||
    errorText.includes('loading chunk') ||
    errorText.includes('failed to load chunk') ||
    errorText.includes('failed to fetch dynamically imported module') ||
    errorText.includes('importing a module script failed') ||
    /failed to load next\.js asset:.*\/_next\/static\//i.test(errorText)
  );
}

export function isIgnoredBrowserInternalError(value: unknown) {
  const errorText = getErrorText(value).toLowerCase();

  return errorText.includes('remoteframeregistration.processchildframemessage');
}

const IGNORED_INJECTED_SCRIPT_FRAME_PATTERNS = [
  /app:\/\/\/src\/mediafilter\.generic-wrapper(?:\.min)?\.js/i,
  /app:\/\/\/static\/sync-loader\.js/i,
  /app:\/\/\/src\/setup\.js/i,
  /^(?:https?:\/\/top-fwz1\.mail\.ru|app:\/\/)\/js\/code\.js(?:[?#].*)?$/im,
];

const IGNORED_INJECTED_SCRIPT_ERROR_PATTERNS = [
  /failed to execute 'postmessage' on 'window': htmliframeelement object could not be cloned/i,
  /htmliframeelement object could not be cloned/i,
  /cannot read propert(?:ies of (?:null|undefined) \(reading 'downlink'\)|y 'downlink' of (?:null|undefined))/i,
];

function getSentryExceptionFrames(event: SentryEvent) {
  return (
    event?.exception?.values?.flatMap((value: DiagnosticException) => [
      ...(value?.stacktrace?.frames || []),
      ...(value?.raw_stacktrace?.frames || []),
    ]) || []
  );
}

function getSentryExceptionText(event: SentryEvent) {
  const exceptionValues = event?.exception?.values || [];

  return [
    event?.message,
    ...exceptionValues.flatMap((value) => [value?.type, value?.value]),
  ]
    .filter(Boolean)
    .map(String)
    .join('\n');
}

export function isIgnoredInjectedScriptError(
  event: SentryEvent,
  originalException?: unknown
) {
  const frames = getSentryExceptionFrames(event);
  const frameText = frames
    .flatMap((frame) => [frame?.filename, frame?.abs_path, frame?.module])
    .filter(Boolean)
    .map(String)
    .join('\n');
  const errorText = [
    getErrorText(originalException),
    getSentryExceptionText(event),
  ]
    .filter(Boolean)
    .join('\n')
    .toLowerCase();
  const hasInjectedFrame = IGNORED_INJECTED_SCRIPT_FRAME_PATTERNS.some(
    (pattern) => pattern.test(frameText)
  );
  const hasInjectedError = IGNORED_INJECTED_SCRIPT_ERROR_PATTERNS.some(
    (pattern) => pattern.test(errorText)
  );

  return hasInjectedFrame && hasInjectedError;
}

// Next.js получает этот invariant при ошибке данных старой сборки на том же URL.
export function isStaleNavigationError(value: unknown) {
  return getErrorText(value).includes(
    'Invariant: attempted to hard navigate to the same URL'
  );
}

export function isRecoverableNavigationError(value: unknown) {
  return isChunkLoadError(value) || isStaleNavigationError(value);
}

export function shouldRecoverResource(
  target: ResourceTarget,
  resourceUrl: string
) {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(resourceUrl, window.location.origin);
    if (
      url.origin !== window.location.origin ||
      !url.pathname.startsWith('/_next/static/')
    )
      return false;
    const tag = String(target?.tagName || '').toLowerCase();
    // Предзагрузка будущей страницы не должна сбрасывать текущую форму.
    return (
      tag === 'script' ||
      (tag === 'link' &&
        String(target?.rel || '').toLowerCase() === 'stylesheet')
    );
  } catch {
    return false;
  }
}

export function maybeReloadAfterChunkError(context = {}) {
  if (typeof window === 'undefined') {
    return false;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return false;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden')
    return false;

  const storageKey = `jaco:chunk-reload:${window.location.pathname}`;

  try {
    const storage = window.sessionStorage;
    if (!storage || storage.getItem(storageKey)) {
      return false;
    }

    storage.setItem(
      storageKey,
      JSON.stringify({
        ts: Date.now(),
        ...context,
      })
    );
  } catch {
    // Без сохранённой отметки перезагрузка может повторяться бесконечно.
    return false;
  }

  window.location.reload();
  return true;
}

export function installGlobalSentryHandlers(Sentry: MonitoringClient) {
  if (!isCustomSentryMonitoringEnabled()) {
    return;
  }

  if (typeof window === 'undefined') {
    return;
  }

  if (window.__JACO_SENTRY_HANDLERS_INSTALLED) {
    return;
  }

  window.__JACO_SENTRY_HANDLERS_INSTALLED = true;

  window.addEventListener('offline', () => {
    Sentry.addBreadcrumb({
      category: 'network',
      message: 'Browser went offline',
      level: 'warning',
      data: getClientNetworkContext(),
    });

    emitInternetIssue({
      type: 'browser_offline',
      source: 'window_event',
      network: getClientNetworkContext(),
    });
  });

  window.addEventListener('online', () => {
    Sentry.addBreadcrumb({
      category: 'network',
      message: 'Browser went online',
      level: 'info',
      data: getClientNetworkContext(),
    });
  });

  window.addEventListener(
    'error',
    (event) => {
      const target = event?.target as (EventTarget & ResourceTarget) | null;

      if (target && target !== window) {
        const resourceUrl = getTargetResourceUrl(target);

        if (!resourceUrl) {
          return;
        }

        const tagName = String(target.tagName || 'resource').toLowerCase();
        const normalizedResourceUrl = normalizeResourceUrl(resourceUrl);
        const resourceDebugContext = getResourceDebugContext(
          target,
          resourceUrl,
          normalizedResourceUrl
        );
        const skipResourceSentry =
          shouldSkipResourceSentryByTag(tagName) ||
          shouldSkipResourceLoadSentry(
            resourceDebugContext.resourceHost ?? '',
            normalizedResourceUrl
          );
        const extra = {
          tagName,
          ...resourceDebugContext,
          ...getClientNetworkContext(),
        };
        const sentryTags = {
          resource_tag: tagName,
          resource_scope: resourceDebugContext.resourceScope || 'unknown',
          resource_host: resourceDebugContext.resourceHost || 'unknown',
          page_path: resourceDebugContext.pagePath || 'unknown',
        };

        if (normalizedResourceUrl.includes('/_next/static/')) {
          if (
            shouldCaptureChunkLoadSentry(
              resourceDebugContext.pagePath ?? undefined
            )
          ) {
            const chunkError = new Error(
              `Failed to load Next.js asset: ${normalizedResourceUrl}`
            );
            chunkError.name = 'ChunkLoadError';

            Sentry.captureException(chunkError, {
              tags: {
                kind: 'chunk_load_error',
                source: 'resource_error',
                ...sentryTags,
              },
              extra,
              fingerprint: [
                'chunk-load-error',
                resourceDebugContext.pagePath || 'unknown',
              ],
            });
          }

          if (shouldRecoverResource(target, normalizedResourceUrl)) {
            maybeReloadAfterChunkError({
              source: 'resource_error',
              resourceUrl: normalizedResourceUrl,
            });
          }

          emitInternetIssue({
            type: 'chunk_asset_failed',
            source: 'resource_error',
            resourceUrl: normalizedResourceUrl,
            tagName,
            network: getClientNetworkContext(),
          });

          return;
        }

        if (isInvalidResourceUrl(normalizedResourceUrl)) {
          if (!skipResourceSentry) {
            Sentry.captureMessage(`Resource has invalid URL: ${tagName}`, {
              level: 'warning',
              tags: {
                kind: 'resource_invalid_url',
                ...sentryTags,
              },
              extra,
              fingerprint: [
                'resource-invalid-url',
                tagName,
                normalizedResourceUrl,
              ],
            });
          }

          emitInternetIssue({
            type: 'resource_invalid_url',
            source: 'resource_data_error',
            module: 'resource_loader',
            code: 'invalid_resource_url',
            resourceUrl: normalizedResourceUrl,
            tagName,
            retryable: false,
            network: getClientNetworkContext(),
          });

          return;
        }

        if (!skipResourceSentry) {
          Sentry.captureMessage(`Resource failed to load: ${tagName}`, {
            level: 'error',
            tags: {
              kind: 'resource_load_error',
              ...sentryTags,
            },
            extra,
            fingerprint: [
              'resource-load-error',
              tagName,
              normalizedResourceUrl,
            ],
          });
        }

        emitInternetIssue({
          type: 'resource_load_failed',
          source: 'resource_error',
          resourceUrl: normalizedResourceUrl,
          tagName,
          network: getClientNetworkContext(),
        });

        return;
      }

      if (isRecoverableNavigationError(event?.error || event?.message)) {
        emitInternetIssue({
          type: 'chunk_runtime_error',
          source: 'window_error',
          code: event?.message || undefined,
          resourceUrl: event?.filename || undefined,
          network: getClientNetworkContext(),
        });

        maybeReloadAfterChunkError({
          source: 'window_error',
          filename: event?.filename || null,
        });
      }
    },
    true
  );

  window.addEventListener('unhandledrejection', (event) => {
    if (!isRecoverableNavigationError(event?.reason)) {
      return;
    }

    emitInternetIssue({
      type: 'chunk_unhandled_rejection',
      source: 'unhandledrejection',
      code: getErrorText(event?.reason),
      network: getClientNetworkContext(),
    });

    maybeReloadAfterChunkError({
      source: 'unhandledrejection',
    });
  });
}

export function waitForYMapsReady({
  timeoutMs = 12000,
  pollIntervalMs = 250,
} = {}) {
  if (typeof window === 'undefined') return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    let pollTimer: number | null = null;
    let finished = false;
    const finish = (ready: boolean) => {
      if (finished) return;
      finished = true;
      if (pollTimer != null) window.clearTimeout(pollTimer);
      window.clearTimeout(deadlineTimer);
      resolve(ready);
    };
    // Один срок ожидания: появление ymaps и вызов его ready callback.
    const deadlineTimer = window.setTimeout(
      () => finish(false),
      Math.max(0, timeoutMs)
    );
    const tick = () => {
      if (window.__JACO_YMAPS_FAILED) {
        finish(false);
        return;
      }
      if (window.ymaps && typeof window.ymaps.ready === 'function') {
        try {
          window.ymaps.ready(
            () => finish(true),
            () => finish(false)
          );
        } catch {
          finish(false);
        }
        return;
      }
      pollTimer = window.setTimeout(tick, Math.max(1, pollIntervalMs));
    };
    tick();
  });
}
