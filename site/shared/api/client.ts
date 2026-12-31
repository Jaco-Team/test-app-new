import type { ApiResult, ApiStatus, TransportResponse } from './responses';
import type { ApiModuleFor, ApiRequest, RequestOptions } from './requests';
import qs from 'query-string';
import axios from 'axios';
import Cookies from 'js-cookie';
import { hmacSha256Hex } from '@/site/shared/lib/requestDigest';
import * as Sentry from '@sentry/nextjs';
import { apiErrorContext } from '@/site/shared/monitoring/apiErrorContext';
import { getVisitIds, trackUmami } from '@/site/shared/analytics/umami';
import {
  bindCheckoutToOrder,
  orderCheckoutData,
} from '@/site/shared/lib/checkoutIdentity';
import { getLocalStorageItem } from '@/site/shared/lib/browserStorage';
import { deviceType } from '@/site/shared/lib/deviceType';
import {
  CHECKOUT_WIDGET_SCRIPT_CONTEXT,
  getPaymentWidgetErrorCode,
} from '@/site/shared/lib/checkoutWidgetLoader';

import {
  emitInternetIssue,
  getClientNetworkContext,
  isCustomSentryMonitoringEnabled,
} from '@/site/shared/monitoring/clientMonitoring';

export type { ApiStatus, CatalogCategory, PageData } from './responses';
export type { ApiRequest, ActionRequest } from './requests';

type Id = number | string;
type RequestMetadata = RequestOptions &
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

type EventDetails = {
  outcome?: string;
  reason?: string;
  duration_ms?: number;
  http_status?: number;
  network_code?: string;
  backend_request_id?: string;
};
type AuthEvent = EventDetails & {
  flow_id?: string;
  auth_action?: string;
  screen?: string;
  number?: string;
};
type PaymentEvent = EventDetails & {
  city_id?: Id;
  payment_flow_id?: string;
  payment_action?: string;
  payment_method?: string;
  payment_confirmation?: string;
  point_id?: Id;
  order_id?: Id;
  amount_minor?: number;
  provider_status?: string;
  widget_target?: string;
  widget_attempt?: number;
  has_payment_session?: boolean;
  provider_error_code?: string;
  script_host?: string;
  script_path?: string;
};
type AddressSuggestions = ApiStatus & {
  results?: {
    title?: { text?: string };
    subtitle?: { text?: string };
    address?: { component?: { kind: string[]; name: string }[] };
  }[];
};

const LEGACY_API_BASE_URL = 'https://api2.jacochef.ru/site/public/index.php/';

function normalizeApiBaseUrl(value?: string) {
  const baseUrl = String(value || '').trim();

  return baseUrl ? `${baseUrl.replace(/\/+$/, '')}/` : LEGACY_API_BASE_URL;
}

const DEFAULT_API_BASE_URL = normalizeApiBaseUrl(
  typeof window === 'undefined'
    ? process.env.SITE_API_INTERNAL_BASE_URL ||
        process.env.NEXT_PUBLIC_SITE_API_BASE_URL
    : process.env.NEXT_PUBLIC_SITE_API_BASE_URL
);
const DEFAULT_API_TIMEOUT_MS = 12000;
const AUTH_API_TIMEOUT_MS = 20000;
// Первый звонок и резервная СМС могут потребовать трёх последовательных обращений к провайдерам.
const WEB_OTP_DELIVERY_TIMEOUT_MS = 55000;
const MIN_API_TIMEOUT_MS = 3000;
const MAX_API_TIMEOUT_MS = 45000;
const RETRYABLE_STATUS_CODES = new Set([408, 425, 429, 500, 502, 503, 504]);
const RETRY_ATTEMPTS = 2;
const NON_IDEMPOTENT_TYPES = new Set([
  'checkauthyandex',
  'create_order',
  'create_order_pre',
  'retry_sbp_payment',
  'create_profile',
  'sendsmsrp',
  'check_recovery_code',
  'set_recovery_pwd',
  'site_login',
  'trueordercash',
  'order_true',
]);
const SAFE_MUTATION_RETRY_TYPES = new Set(['site_login', 'checkauthyandex']);
const AUTH_FLOW_STORAGE_KEY = 'jaco_auth_flow_id';
const PAYMENT_FLOW_STORAGE_KEY = 'jaco_payment_flow_id';
let paymentFlowMemory = '';
const TRACKED_AUTH_TYPES = new Set([
  'site_login',
  'create_profile',
  'check_profile',
  'check_recovery_code',
  'set_recovery_pwd',
  'sendsmsrp',
  'getyalinkauth',
  'checkauthyandex',
]);
const TRACKED_PAYMENT_TYPES = new Set([
  'confirm_paid_order',
  'create_order_pre',
  'check_pay_order',
  'check_pay_order_card',
  'order_true',
]);

function createAuthFlowId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  return `auth-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 14)}`;
}

export function getAuthFlowId({ renew = false } = {}) {
  if (typeof window === 'undefined') {
    return '';
  }

  try {
    let flowId = renew
      ? ''
      : window.sessionStorage.getItem(AUTH_FLOW_STORAGE_KEY);

    if (!flowId) {
      flowId = createAuthFlowId();
      window.sessionStorage.setItem(AUTH_FLOW_STORAGE_KEY, flowId);
    }

    return flowId;
  } catch {
    return createAuthFlowId();
  }
}

export function beginAuthFlow() {
  return getAuthFlowId({ renew: true });
}

export function endAuthFlow() {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.removeItem(AUTH_FLOW_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private/restricted browser contexts.
  }
}

function createPaymentFlowId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  // Идентификатор аналитической цепочки для браузеров без randomUUID.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (digit) => {
    const value = Math.floor(Math.random() * 16);
    return (digit === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

export function getPaymentFlowId({ renew = false, create = true } = {}) {
  if (typeof window === 'undefined') return '';

  try {
    let flowId = renew
      ? ''
      : window.sessionStorage.getItem(PAYMENT_FLOW_STORAGE_KEY) ||
        paymentFlowMemory;

    if (!flowId && create) {
      flowId = createPaymentFlowId();
      window.sessionStorage.setItem(PAYMENT_FLOW_STORAGE_KEY, flowId);
    }

    paymentFlowMemory = flowId || '';

    return flowId || '';
  } catch {
    if (renew) paymentFlowMemory = '';
    if (!paymentFlowMemory && create) paymentFlowMemory = createPaymentFlowId();

    return paymentFlowMemory;
  }
}

export function beginPaymentFlow() {
  return getPaymentFlowId({ renew: true });
}

export function endPaymentFlow() {
  if (typeof window === 'undefined') return;

  paymentFlowMemory = '';

  try {
    window.sessionStorage.removeItem(PAYMENT_FLOW_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private/restricted browser contexts.
  }
}

function clientEventPath() {
  const path = window.location?.pathname || '/';
  // Сегмент после вида анкеты даёт доступ к форме отзыва.
  const feedback = path.match(/^\/feedback\/(stars|emoji)(?:\/|$)/i);
  return feedback ? '/feedback/' + feedback[1].toLowerCase() : path;
}

// beacon: событие отправляется прямо перед уходом со страницы (переход в банк), и обычный
// запрос браузер может оборвать.
export function trackPaymentClientEvent(
  clientStage: string,
  details: PaymentEvent = {},
  options: { beacon?: boolean } = {}
) {
  try {
    sendPaymentClientEvent(clientStage, details, options);
  } catch {}
}

function sendPaymentClientEvent(
  clientStage: string,
  details: PaymentEvent,
  options: { beacon?: boolean }
) {
  if (typeof window === 'undefined') return;

  let token;
  try {
    token = Cookies.get('token');
  } catch {}
  if (!token) token = getLocalStorageItem('token');
  const connection = window.navigator?.connection;
  const path = clientEventPath();
  const routeCity = path.split('/')[1];
  const requestedCity = details.city_id;
  const cityId =
    requestedCity === 'samara' ||
    requestedCity === 'togliatti' ||
    (typeof requestedCity === 'number' &&
      Number.isSafeInteger(requestedCity) &&
      requestedCity > 0)
      ? requestedCity
      : ['samara', 'togliatti'].includes(routeCity)
        ? routeCity
        : undefined;
  const payload = {
    type: 'payment_event',
    token,
    city_id: cityId,
    client_stage: clientStage,
    payment_flow_id: details.payment_flow_id || getPaymentFlowId(),
    payment_action: details.payment_action,
    payment_method: details.payment_method,
    payment_confirmation: ['embedded', 'redirect'].includes(
      details.payment_confirmation ?? ''
    )
      ? details.payment_confirmation
      : undefined,
    outcome: details.outcome,
    reason: details.reason,
    duration_ms: details.duration_ms,
    http_status: details.http_status,
    network_code: details.network_code,
    backend_request_id: details.backend_request_id,
    point_id: details.point_id,
    order_id: details.order_id,
    amount_minor: details.amount_minor,
    provider_status: details.provider_status,
    widget_target: details.widget_target,
    widget_attempt: details.widget_attempt,
    has_payment_session: details.has_payment_session,
    provider_error_code: details.provider_error_code
      ? getPaymentWidgetErrorCode(details.provider_error_code)
      : undefined,
    script_host:
      details.script_host === CHECKOUT_WIDGET_SCRIPT_CONTEXT.script_host
        ? details.script_host
        : undefined,
    script_path:
      details.script_path === CHECKOUT_WIDGET_SCRIPT_CONTEXT.script_path
        ? details.script_path
        : undefined,
    online: window.navigator?.onLine,
    effective_type: connection?.effectiveType,
    device_type: deviceType(window.navigator),
    path,
    ts: Math.floor(Date.now() / 1000),
  };
  const body = qs.stringify(
    Object.fromEntries(
      Object.entries(payload).filter(
        ([, value]) => value !== undefined && value !== null && value !== ''
      )
    )
  );

  if (options.beacon && typeof window.navigator?.sendBeacon === 'function') {
    try {
      const sent = window.navigator.sendBeacon(
        `${DEFAULT_API_BASE_URL}cart`,
        new Blob([body], { type: 'application/x-www-form-urlencoded' })
      );
      if (sent) return;
    } catch {
      // Ниже — обычный запрос.
    }
  }

  void axios
    .post<unknown>(`${DEFAULT_API_BASE_URL}cart`, body, { timeout: 3000 })
    .catch((): undefined => undefined);
}

function shouldTrackPaymentRequest(
  module: string,
  requestType: string,
  data: RequestMetadata = {}
) {
  if (
    String(module || '').toLowerCase() !== 'cart' ||
    !TRACKED_PAYMENT_TYPES.has(requestType)
  ) {
    return false;
  }

  if (requestType === 'create_order_pre') {
    return ['online', 'pay_page', 'sbp'].includes(
      String(data?.typePay || '').toLowerCase()
    );
  }

  if (requestType === 'order_true') {
    return Boolean(
      data?.payment_flow_id || getPaymentFlowId({ create: false })
    );
  }

  return true;
}

function trackCheckoutOrder(
  flowId: string,
  request: RequestMetadata,
  response: TransportResponse,
  retrySbp: boolean
) {
  if (response?.st !== true && !response?.payment_order) return;
  if (retrySbp && (response.status !== 'pending' || !response.confirmation_url))
    return;

  const order = response.check?.order;
  const pointId = Number(
    order?.point_id ?? response.payment_order?.point_id ?? request.point_id
  );
  const orderId = Number(
    order?.order_id ??
      response.payment_order?.order_id ??
      response.order_id ??
      (retrySbp ? request.order_id : null)
  );
  if (
    !Number.isSafeInteger(pointId) ||
    pointId <= 0 ||
    !Number.isSafeInteger(orderId) ||
    orderId <= 0
  )
    return;

  if (!retrySbp && request.checkout_id)
    bindCheckoutToOrder(request.checkout_id, pointId, orderId);
  if (!flowId || response?.st !== true) return;
  const method =
    retrySbp || String(request.typePay).toLowerCase() === 'sbp'
      ? 'sbp'
      : 'card';
  trackUmami(
    'checkout_payment_started',
    {
      ...orderCheckoutData(pointId, orderId),
      payment_flow_id: flowId,
      point_id: pointId,
      order_id: orderId,
      payment_method: method,
    },
    {
      onTrackerLoad: true,
      onceKey: `jaco_checkout_payment_started:${flowId}:${pointId}:${orderId}:${method}`,
    }
  );
}

function authScreenForAction(action: string) {
  if (action === 'create_profile' || action === 'sendsmsrp') return 'login_sms';
  if (action === 'check_profile' || action === 'check_recovery_code')
    return 'otp';
  if (action === 'set_recovery_pwd') return 'password';
  if (action === 'site_login') return 'password';
  if (action === 'getyalinkauth' || action === 'checkauthyandex')
    return 'yandex';

  return 'start';
}

export function trackAuthClientEvent(
  clientStage: string,
  details: AuthEvent = {}
) {
  if (typeof window === 'undefined') {
    return;
  }

  const connection = window.navigator?.connection;
  const payload = {
    type: 'client_event',
    client_stage: clientStage,
    flow_id: details.flow_id || getAuthFlowId(),
    auth_action: details.auth_action,
    screen: details.screen,
    outcome: details.outcome,
    reason: details.reason,
    duration_ms: details.duration_ms,
    http_status: details.http_status,
    network_code: details.network_code,
    backend_request_id: details.backend_request_id,
    number: details.number,
    online: window.navigator?.onLine,
    effective_type: connection?.effectiveType,
    path: clientEventPath(),
    ts: Math.floor(Date.now() / 1000),
  };
  const body = qs.stringify(
    Object.fromEntries(
      Object.entries(payload).filter(
        ([, value]) => value !== undefined && value !== null && value !== ''
      )
    )
  );

  void axios
    .post<unknown>(`${DEFAULT_API_BASE_URL}auth`, body, { timeout: 3000 })
    .catch((): undefined => undefined);
}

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

function getApiTimeoutMs(module = '', data: RequestMetadata = {}) {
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

  return DEFAULT_API_TIMEOUT_MS;
}

function getRetryAttempts(data: RequestMetadata = {}) {
  return normalizeBoundedInt(data?.__retryAttempts, 1, 3, RETRY_ATTEMPTS);
}

function getRequestType(data: RequestMetadata = {}) {
  return String(data?.type || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '');
}

function isMutationRequest(data: RequestMetadata = {}) {
  const requestType = getRequestType(data);

  if (!requestType) {
    return false;
  }

  if (NON_IDEMPOTENT_TYPES.has(requestType)) {
    return true;
  }

  if (requestType.startsWith('get_') || requestType.startsWith('check_')) {
    return false;
  }

  return /^(create_|save_|update_|delete_|remove_|add_|send|set)/.test(
    requestType
  );
}

function shouldRetryRequest(data: RequestMetadata = {}) {
  const requestType = getRequestType(data);

  if (data?.__disableRetry === true) {
    return false;
  }

  // Потерянный ответ не доказывает, что заказ/СМС не были созданы.
  if (
    NON_IDEMPOTENT_TYPES.has(requestType) &&
    !SAFE_MUTATION_RETRY_TYPES.has(requestType)
  ) {
    return false;
  }

  if (data?.__forceRetry === true) {
    return true;
  }

  if (SAFE_MUTATION_RETRY_TYPES.has(requestType)) {
    return true;
  }

  return !isMutationRequest(data);
}

function stripInternalRequestKeys(data: RequestMetadata = {}): RequestMetadata {
  return Object.fromEntries(
    Object.entries(data || {}).filter(([key]) => !String(key).startsWith('__'))
  );
}

type AttemptMetadata = {
  module?: string;
  attempt?: number;
  requestUrl?: string;
  retryableError?: boolean;
  canRetry?: boolean;
  timeoutMs?: number;
  durationMs?: number;
  visibilityState?: string;
};
type RequestError = {
  code?: string;
  __CANCEL__?: boolean;
  response?: {
    status?: number;
    headers?: Record<string, string>;
    data?: string | { text?: string };
  };
  jacoAttemptMeta?: AttemptMetadata;
};

function isRetryableApiError(error: RequestError) {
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

function shouldReportInternetIssue(
  error: RequestError,
  data: RequestMetadata = {}
) {
  const requestType = getRequestType(data);

  if (requestType === 'save_user_actions') {
    return false;
  }

  return isRetryableApiError(error);
}

function shouldCaptureApiError(data: RequestMetadata = {}) {
  return getRequestType(data) !== 'save_user_actions';
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function attachRequestAttemptMeta(
  error: RequestError,
  meta: AttemptMetadata = {}
) {
  if (error && typeof error === 'object') {
    error.jacoAttemptMeta = {
      ...(error.jacoAttemptMeta || {}),
      ...meta,
    };
  }

  return error;
}

function getSafeRequestMeta(data: RequestMetadata = {}) {
  return {
    type: data?.type ?? null,
    page: data?.page ?? null,
    city_id: data?.city_id ?? null,
    hasToken: Boolean(data?.token),
    hasCart: Boolean(data?.cart),
    keys: Object.keys(data || {}).sort(),
  };
}

function captureApiError({
  module,
  requestUrl,
  requestMeta,
  error,
  source,
}: {
  module: string;
  requestUrl: string;
  requestMeta: Record<string, unknown> & {
    type?: string | null;
    background?: boolean;
  };
  error: RequestError;
  source: 'api' | 'apiAddress';
}) {
  if (!isCustomSentryMonitoringEnabled()) {
    return;
  }

  const context = apiErrorContext({
    module,
    source,
    requestMeta,
    attemptMeta: error?.jacoAttemptMeta,
    error,
  });
  if (context.skip) return;
  Sentry.withScope((scope) => {
    for (const [key, value] of Object.entries(context.tags))
      scope.setTag(key, value);
    scope.setLevel(context.level);

    scope.setContext('network', getClientNetworkContext());
    scope.setExtra('requestUrl', requestUrl);
    scope.setExtra('requestMeta', requestMeta);
    scope.setExtra('attemptMeta', error?.jacoAttemptMeta || null);
    scope.setExtra('responseDataType', typeof error?.response?.data);
    if (context.requestId)
      scope.setExtra('backend_request_id', context.requestId);
    scope.setFingerprint(context.fingerprint);

    Sentry.captureException(error);
  });
}

async function postWithRetry({
  module,
  body,
  data,
}: {
  module: string;
  body: string;
  data: RequestMetadata;
}) {
  const requestUrl = `${DEFAULT_API_BASE_URL}${module}`;
  const requestTimeout = getApiTimeoutMs(module, data);
  const canRetry = shouldRetryRequest(data);
  const attemptsCount = canRetry ? getRetryAttempts(data) : 1;
  let lastError = null;
  const startedAt = Date.now();

  for (let attempt = 1; attempt <= attemptsCount; attempt += 1) {
    try {
      const response = await axios.post<TransportResponse | string>(
        requestUrl,
        body,
        {
          timeout: requestTimeout,
        }
      );

      if (attempt > 1) {
        Sentry.addBreadcrumb({
          category: 'api',
          level: 'info',
          message: 'API request recovered via retry',
          data: {
            module,
            attempt,
            requestUrl,
          },
        });
      }

      return {
        response,
        requestUrl,
        attempt,
      };
    } catch (cause) {
      const error: RequestError =
        cause && typeof cause === 'object' ? cause : new Error(String(cause));
      const retryableError = isRetryableApiError(error);
      const hasAttemptsLeft = attempt < attemptsCount;

      lastError = attachRequestAttemptMeta(error, {
        module,
        attempt,
        requestUrl,
        retryableError,
        canRetry,
        timeoutMs: requestTimeout,
        durationMs: Date.now() - startedAt,
        visibilityState:
          typeof document !== 'undefined'
            ? document.visibilityState
            : undefined,
      });

      if (!canRetry || !retryableError || !hasAttemptsLeft) {
        throw lastError;
      }

      await sleep(250 * attempt);
    }
  }

  throw lastError || new Error('API request failed without error details');
}

export function api<const R extends ApiRequest>(
  module: ApiModuleFor<NoInfer<R>>,
  data: R
): Promise<ApiResult<R>>;
export function api(module: string, data: RequestMetadata): Promise<unknown> {
  const now = Math.floor(Date.now() / 1000);
  const requestConfig = data && typeof data === 'object' ? data : {};
  const safeData = stripInternalRequestKeys(requestConfig);
  const requestType = getRequestType(safeData);
  const trackAuthRequest =
    String(module || '').toLowerCase() === 'auth' &&
    TRACKED_AUTH_TYPES.has(requestType);
  const trackPaymentRequest = shouldTrackPaymentRequest(
    module,
    requestType,
    safeData
  );
  const retrySbp = module === 'cart' && requestType === 'retry_sbp_payment';
  const flowId = trackAuthRequest ? getAuthFlowId() : '';
  const paymentFlowId =
    trackPaymentRequest || retrySbp
      ? safeData?.payment_flow_id ||
        (retrySbp ? beginPaymentFlow() : getPaymentFlowId())
      : '';
  const requestData = {
    ...safeData,
    ...(flowId ? { flow_id: flowId } : {}),
    // vid/sid визита: бэкенд кладёт их в auth.attempt, Chef склеивает с Umami.
    ...(trackAuthRequest ? getVisitIds() : {}),
    ...(paymentFlowId ? { payment_flow_id: paymentFlowId } : {}),
  };
  const authStartedAt = trackAuthRequest ? Date.now() : 0;
  const paymentStartedAt = trackPaymentRequest ? Date.now() : 0;

  if (trackAuthRequest) {
    trackAuthClientEvent('request_started', {
      flow_id: flowId,
      auth_action: requestType,
      screen: authScreenForAction(requestType),
      number: safeData?.number,
    });
  }

  if (trackPaymentRequest) {
    trackPaymentClientEvent('request_started', {
      payment_flow_id: paymentFlowId,
      payment_action: requestType,
      payment_method: safeData?.typePay,
      point_id: safeData?.point_id,
      order_id: safeData?.order_id,
      outcome: 'pending',
    });
  }

  const payload = { ...requestData, ts: now };
  const bodyStr = qs.stringify(payload);

  // ВАЖНО: ключ подписи попадает в публичный JS-бандл, поэтому валидный sig может
  // вычислить любой скрипт. Это лишь проверка целостности формата запроса клиента,
  // а не секрет, авторизация или защита от ботов. SmartCaptcha и серверный
  // rate-limit на отправке СМС и формах обратной связи отключать нельзя.
  const sig = hmacSha256Hex(now + bodyStr, 'jaco—food');

  const body = qs.stringify({ ...payload, sig });

  return postWithRetry({ module, body, data: requestConfig })
    .then(({ response }) => {
      const result =
        typeof response.data === 'string'
          ? {
              st: false,
              text: response.data,
              // HTML от прокси не означает отказ авторизации или недействительный код.
              ...((requestType === 'check_token' ||
                requestType === 'get_promo') && { transport_error: true }),
            }
          : response.data;
      if (
        (String(module).toLowerCase() === 'cart' &&
          requestType === 'create_order_pre') ||
        retrySbp
      ) {
        trackCheckoutOrder(paymentFlowId, safeData, result, retrySbp);
      }
      if (trackAuthRequest) {
        const choosingChannel =
          result?.error_code === 'delivery_channel_required' &&
          result.channel_selection_required === true;
        const requestFailed = result?.st === false;
        trackAuthClientEvent('request_finished', {
          flow_id: flowId,
          auth_action: requestType,
          screen: authScreenForAction(requestType),
          number: safeData?.number,
          outcome: choosingChannel
            ? 'pending'
            : requestFailed
              ? 'failure'
              : 'success',
          reason: choosingChannel
            ? 'delivery_channel_required'
            : requestFailed
              ? 'backend_rejected'
              : undefined,
          duration_ms: Date.now() - authStartedAt,
          http_status: response?.status,
          backend_request_id: response?.headers?.['x-request-id'],
        });
        // Umami: результат шага авторизации (docs/AUTH_METRICS.md в laravel-api-site).
        if (!choosingChannel) {
          trackUmami('auth_result', {
            action: requestType,
            ok: !requestFailed,
            error_code: requestFailed
              ? String(result?.error_code || 'backend_rejected')
              : undefined,
            channel:
              typeof result?.type === 'string' && result.type !== 'text'
                ? result.type.toLowerCase()
                : undefined,
          });
        }
      }

      if (trackPaymentRequest) {
        const requestFailed = result?.st === false;
        trackPaymentClientEvent('request_finished', {
          payment_flow_id: paymentFlowId,
          payment_action: requestType,
          payment_method: safeData?.typePay,
          point_id: result?.check?.order?.point_id ?? safeData?.point_id,
          order_id:
            result?.check?.order?.order_id ??
            result?.order_id ??
            safeData?.order_id,
          has_payment_session: Boolean(result?.pay),
          outcome: requestFailed ? 'failure' : 'success',
          reason: requestFailed ? 'backend_rejected' : undefined,
          duration_ms: Date.now() - paymentStartedAt,
          http_status: response?.status,
          backend_request_id: response?.headers?.['x-request-id'],
        });
      }

      return result;
    })
    .catch((error: RequestError) => {
      console.error(error);

      const lastUrl =
        error?.jacoAttemptMeta?.requestUrl ||
        `${DEFAULT_API_BASE_URL}${module}`;
      const responseStatus = error?.response?.status;
      const errorCode = String(error?.code || '').toUpperCase() || undefined;
      const isRetryable = isRetryableApiError(error);

      if (trackAuthRequest) {
        trackAuthClientEvent('request_network_error', {
          flow_id: flowId,
          auth_action: requestType,
          screen: authScreenForAction(requestType),
          number: safeData?.number,
          outcome: 'error',
          reason: 'request_exception',
          duration_ms: Date.now() - authStartedAt,
          http_status: responseStatus,
          network_code: errorCode,
          backend_request_id: error?.response?.headers?.['x-request-id'],
        });
        trackUmami('auth_result', {
          action: requestType,
          ok: false,
          error_code: 'network_error',
        });
      }

      if (trackPaymentRequest) {
        trackPaymentClientEvent('request_network_error', {
          payment_flow_id: paymentFlowId,
          payment_action: requestType,
          payment_method: safeData?.typePay,
          point_id: safeData?.point_id,
          order_id: safeData?.order_id,
          outcome: 'error',
          reason: 'request_exception',
          duration_ms: Date.now() - paymentStartedAt,
          http_status: responseStatus,
          network_code: errorCode,
          backend_request_id: error?.response?.headers?.['x-request-id'],
        });
      }

      if (shouldCaptureApiError(safeData)) {
        captureApiError({
          module,
          requestUrl: lastUrl,
          requestMeta: {
            ...getSafeRequestMeta(safeData),
            ...(requestConfig.__background === true
              ? { background: true }
              : {}),
            canRetry: shouldRetryRequest(requestConfig),
            timeoutMs: getApiTimeoutMs(module, requestConfig),
            isRetryable,
          },
          error,
          source: 'api',
        });
      }

      if (
        isCustomSentryMonitoringEnabled() &&
        shouldReportInternetIssue(error, safeData)
      ) {
        emitInternetIssue({
          type: 'api_request_failed',
          source: 'api',
          module: module || 'root',
          requestType: getRequestType(safeData),
          status: responseStatus,
          code: errorCode,
          retryable: isRetryable,
          attempt: error?.jacoAttemptMeta?.attempt || 1,
          url: lastUrl,
          network: getClientNetworkContext(),
        });
      }

      const responseText =
        typeof error?.response?.data === 'string'
          ? error.response.data
          : error?.response?.data?.text;

      return {
        st: false,
        text:
          requestConfig.__preserveErrorText === true &&
          typeof responseText === 'string' &&
          responseText.trim()
            ? responseText.trim()
            : 'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.',
        // Запрос не дошёл или не получил ответа; повторы уже сделаны выше.
        transport_error: true,
      };
    });
}

export async function apiAddress(
  city: string,
  value: string
): Promise<AddressSuggestions | undefined> {
  if (city.length > 0 && value.length > 0) {
    const urlApi = `https://suggest-maps.yandex.ru/v1/suggest?text=${city},${value}&types=geo,locality,province,area,district,street,house&print_address=1&results=7&apikey=${process.env.NEXT_PUBLIC_YANDEX_TOKEN_SUGGEST}`;

    return axios
      .post<AddressSuggestions | string>(urlApi, undefined, {
        timeout: getApiTimeoutMs(),
      })
      .then((response) => {
        if (typeof response.data == 'string') {
          return {
            st: false,
            text: response.data,
          };
        }

        return response.data;
      })
      .catch((error: RequestError): undefined => {
        console.error(error);

        captureApiError({
          module: 'yandex-suggest',
          requestUrl: urlApi,
          requestMeta: {
            cityProvided: Boolean(city),
            queryLength: value?.length ?? 0,
          },
          error,
          source: 'apiAddress',
        });
        return undefined;
      });
  }
}
