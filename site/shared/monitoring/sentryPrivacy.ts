import type { Breadcrumb, Event as SentryEvent } from '@sentry/nextjs';

type DiagnosticSpan = {
  name?: string;
  description?: string;
  attributes?: unknown;
  data?: unknown;
  links?: { attributes?: unknown }[];
};

// В старых событиях Sentry стек иногда приходит и в исходном виде.
type ExceptionValue = NonNullable<
  NonNullable<SentryEvent['exception']>['values']
>[number];
export type DiagnosticException = ExceptionValue & {
  raw_stacktrace?: ExceptionValue['stacktrace'];
};

export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as [],
  urlQueryParams: false,
};

export function cleanMonitoringUrl(value: string) {
  if (typeof value !== 'string') return value;
  return value
    .split(/[?#]/, 1)[0]
    .replace(/(\/feedback\/(?:stars|emoji))\/.*/i, '$1');
}

// URL встречаются и внутри сообщений Next.js, а не только в request.url.
export function cleanMonitoringText(value: string) {
  if (typeof value !== 'string') return value;
  return value.replace(/(?:https?:\/\/|\/)[^\s"'<>`]+/g, cleanMonitoringUrl);
}

const PRIVATE_DIAGNOSTIC_KEY =
  /^(?:password|passwd|token|access_token|refresh_token|authorization|cookie|cookies|headers|body|data|request_body|response_body|phone|number|email|sms_code|code_sms|query_string|query)$/i;
const URL_DIAGNOSTIC_KEY =
  /(?:url|uri|referrer|referer|failedRoute|http\.target|http\.route|path|pathname|from|to)$/i;

function cleanDiagnosticData(
  value: unknown,
  key = '',
  depth = 0,
  ancestors = new Set<object>()
): unknown {
  if (typeof value === 'string') {
    return URL_DIAGNOSTIC_KEY.test(key)
      ? cleanMonitoringUrl(value)
      : cleanMonitoringText(value);
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 8 || ancestors.has(value)) return '[omitted]';
  const nextAncestors = new Set(ancestors).add(value);
  if (Array.isArray(value))
    return value.map((item) =>
      cleanDiagnosticData(item, key, depth + 1, nextAncestors)
    );
  const result: Record<string, unknown> = {};
  for (const [childKey, child] of Object.entries(value)) {
    if (!PRIVATE_DIAGNOSTIC_KEY.test(childKey))
      result[childKey] = cleanDiagnosticData(
        child,
        childKey,
        depth + 1,
        nextAncestors
      );
  }
  return result;
}

// SDK 11 вызывает этот callback и для корневого streamed span.
export function sanitizeSentrySpan<T extends DiagnosticSpan>(span: T): T {
  for (const key of ['name', 'description'] as const) {
    if (typeof span[key] === 'string')
      span[key] = cleanMonitoringText(span[key]);
  }
  if (span.attributes) span.attributes = cleanDiagnosticData(span.attributes);
  if (span.data) span.data = cleanDiagnosticData(span.data);
  for (const link of span.links || []) {
    if (link.attributes) link.attributes = cleanDiagnosticData(link.attributes);
  }
  return span;
}

export function sanitizeSentryBreadcrumb(breadcrumb: Breadcrumb) {
  if (breadcrumb.category === 'console') return null;
  if (breadcrumb.message)
    breadcrumb.message = cleanMonitoringText(breadcrumb.message);
  if (breadcrumb.data)
    breadcrumb.data = cleanDiagnosticData(
      breadcrumb.data
    ) as Breadcrumb['data'];
  return breadcrumb;
}

export function sanitizeSentryEvent<T extends SentryEvent>(event: T): T {
  delete event.user;
  if (event.tags)
    event.tags = cleanDiagnosticData(event.tags) as SentryEvent['tags'];
  if (event.transaction)
    event.transaction = cleanMonitoringText(event.transaction);
  const sampling = event.sdkProcessingMetadata?.dynamicSamplingContext;
  if (sampling?.transaction)
    sampling.transaction = cleanMonitoringText(sampling.transaction);
  if (event.logentry)
    event.logentry = cleanDiagnosticData(
      event.logentry
    ) as SentryEvent['logentry'];
  if (event.request) {
    event.request = { ...event.request };
    if (event.request.url)
      event.request.url = cleanMonitoringUrl(event.request.url);
    for (const key of [
      'data',
      'cookies',
      'headers',
      'query_string',
      'env',
    ] as const)
      delete event.request[key];
  }
  if (event.message) event.message = cleanMonitoringText(event.message);
  const exceptions: DiagnosticException[] = event.exception?.values || [];
  for (const exception of exceptions) {
    if (exception.value) exception.value = cleanMonitoringText(exception.value);
    for (const trace of [exception.stacktrace, exception.raw_stacktrace]) {
      for (const frame of trace?.frames || []) {
        for (const key of ['filename', 'abs_path'] as const) {
          if (frame[key]) frame[key] = cleanMonitoringUrl(frame[key]);
        }
      }
    }
  }
  if (event.fingerprint)
    event.fingerprint = event.fingerprint.map(cleanMonitoringText);
  if (event.breadcrumbs)
    event.breadcrumbs = event.breadcrumbs
      .map(sanitizeSentryBreadcrumb)
      .filter((entry) => entry !== null);
  if (event.contexts)
    event.contexts = cleanDiagnosticData(
      event.contexts
    ) as SentryEvent['contexts'];
  if (event.extra)
    event.extra = cleanDiagnosticData(event.extra) as SentryEvent['extra'];
  for (const span of event.spans || []) sanitizeSentrySpan(span);
  return event;
}
