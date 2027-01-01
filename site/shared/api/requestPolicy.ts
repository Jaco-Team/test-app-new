import type { ApiAction, RequestOptions } from './requests';

type Id = number | string;
export type RequestMetadata = RequestOptions &
  Record<string, unknown> & {
    type?: string;
    city_id?: Id;
    page?: string;
    token?: string | null;
    user_id?: Id;
    typePay?: string;
    point_id?: Id;
    order_id?: Id;
    number?: string;
    delivery_channel?: string;
    payment_flow_id?: string;
    checkout_id?: string;
  };

const DEFAULT_API_TIMEOUT_MS = 12000;
const AUTH_API_TIMEOUT_MS = 20000;
// Первый звонок и резервная СМС могут потребовать трёх последовательных обращений к провайдерам.
const WEB_OTP_DELIVERY_TIMEOUT_MS = 55000;
const MIN_API_TIMEOUT_MS = 3000;
const MAX_API_TIMEOUT_MS = 45000;
const RETRYABLE_STATUS_CODES = new Set([408, 425, 429, 500, 502, 503, 504]);
const RETRY_ATTEMPTS = 2;
// Только явно перечисленные чтения. Новая команда не получит повтор по имени или __forceRetry.
const RETRYABLE_READS = new Set<string>([
  'get_page_info',
  'get_sitemap',
  'get_banners',
  'get_banner_one',
  'get_items_cat',
  'get_item',
  'get_addr_zone_web',
  'get_point_list',
  'get_date_pred',
  'get_times_pred',
  'get_my_saved_addr',
  'get_promo',
  'check_my_cart',
  'get_order_attempt',
  'check_token',
  'get_data_for_streets',
  'get_my_promos',
  'get_my_info',
  'get_my_count_orders_promos',
  'get_my_orders_new_',
  'get_order',
  'check_street',
  'get_city_street_zone',
  'get_form',
] satisfies ApiAction[]);

function normalizeBoundedInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;

  const rounded = Math.round(num);
  if (rounded < min) return min;
  if (rounded > max) return max;

  return rounded;
}

export function getApiTimeoutMs(module = '', data: RequestMetadata = {}) {
  const requestOverrideTimeout = normalizeBoundedInt(
    data?.__timeoutMs,
    MIN_API_TIMEOUT_MS,
    MAX_API_TIMEOUT_MS,
    NaN
  );

  if (Number.isFinite(requestOverrideTimeout)) {
    return requestOverrideTimeout;
  }

  if (
    String(module || '')
      .trim()
      .toLowerCase() === 'auth'
  ) {
    const type = getRequestType(data);
    if (
      data.delivery_channel &&
      (type === 'create_profile' || type === 'sendsmsrp')
    ) {
      return WEB_OTP_DELIVERY_TIMEOUT_MS;
    }
    return AUTH_API_TIMEOUT_MS;
  }

  // Два обращения к очереди и создание платежа могут занять больше 12 секунд.
  if (getRequestType(data) === 'create_order_pre') return 40000;
  return DEFAULT_API_TIMEOUT_MS;
}

export function getRetryAttempts(data: RequestMetadata = {}) {
  return normalizeBoundedInt(data?.__retryAttempts, 1, 3, RETRY_ATTEMPTS);
}

export function getRequestType(data: RequestMetadata = {}) {
  return String(data?.type || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '');
}

export function shouldRetryRequest(data: RequestMetadata = {}) {
  return !data.__disableRetry && RETRYABLE_READS.has(getRequestType(data));
}

export function stripInternalRequestKeys(
  data: RequestMetadata = {}
): RequestMetadata {
  return Object.fromEntries(
    Object.entries(data || {}).filter(([key]) => !String(key).startsWith('__'))
  );
}

export type AttemptMetadata = {
  module?: string;
  attempt?: number;
  requestUrl?: string;
  retryableError?: boolean;
  canRetry?: boolean;
  timeoutMs?: number;
  durationMs?: number;
  visibilityState?: string;
};
export type RequestError = {
  code?: string;
  __CANCEL__?: boolean;
  response?: {
    status?: number;
    headers?: Record<string, string>;
    data?: string | { text?: string };
  };
  jacoAttemptMeta?: AttemptMetadata;
};

export function isRetryableApiError(error: RequestError) {
  const status = error?.response?.status;

  if (typeof status === 'number') {
    return RETRYABLE_STATUS_CODES.has(status);
  }

  const code = String(error?.code || '').toUpperCase();

  return [
    'ECONNABORTED',
    'ECONNREFUSED',
    'ECONNRESET',
    'ENETUNREACH',
    'EAI_AGAIN',
    'ETIMEDOUT',
    'ERR_NETWORK',
  ].includes(code);
}
