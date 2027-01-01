import type { TransportResponse } from './responses';
import type { Id } from './models';
import type { RequestMetadata } from './requestPolicy';
import { DEFAULT_API_BASE_URL } from './apiEndpoint';
import { isIsolatedSite } from '../routing/tracking';
import qs from 'query-string';
import axios from 'axios';
import Cookies from 'js-cookie';
import { trackUmami } from '@/site/shared/analytics/umami';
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

const AUTH_FLOW_STORAGE_KEY = 'jaco_auth_flow_id';
const PAYMENT_FLOW_STORAGE_KEY = 'jaco_payment_flow_id';
let paymentFlowMemory = '';
export const TRACKED_AUTH_TYPES = new Set([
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

  if (isIsolatedSite()) return;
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

export function shouldTrackPaymentRequest(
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

export function trackCheckoutOrder(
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

export function authScreenForAction(action: string) {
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

  if (isIsolatedSite()) return;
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
