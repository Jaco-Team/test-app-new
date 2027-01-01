import type { RequestMetadata, RequestError } from './requestPolicy';
import type { TransportResponse } from './responses';
import { getVisitIds, trackUmami } from '@/site/shared/analytics/umami';
import {
  trackCheckoutOrder,
  trackAuthClientEvent,
  trackPaymentClientEvent,
  shouldTrackPaymentRequest,
  authScreenForAction,
  beginPaymentFlow,
  getAuthFlowId,
  getPaymentFlowId,
  TRACKED_AUTH_TYPES,
} from './requestEvents';

export function observeRequest(
  module: string,
  requestType: string,
  safeData: RequestMetadata
) {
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

  return {
    requestData,
    completed(
      result: TransportResponse,
      response: { status: number; headers?: Record<string, unknown> }
    ) {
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
              ? result.error_code || 'backend_rejected'
              : undefined,
          duration_ms: Date.now() - authStartedAt,
          http_status: response?.status,
          backend_request_id: requestId(response.headers),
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
          reason: requestFailed
            ? result.error_code || 'backend_rejected'
            : undefined,
          duration_ms: Date.now() - paymentStartedAt,
          http_status: response?.status,
          backend_request_id: requestId(response.headers),
        });
      }
    },
    failed(error: RequestError) {
      const responseStatus = error?.response?.status;
      const errorCode = String(error?.code || '').toUpperCase() || undefined;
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
    },
  };
}

function requestId(headers?: Record<string, unknown>) {
  const value = headers?.['x-request-id'];
  return typeof value === 'string' ? value : undefined;
}
