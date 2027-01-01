import * as Sentry from '@sentry/nextjs';
import { apiErrorContext } from '@/site/shared/monitoring/apiErrorContext';
import {
  emitInternetIssue,
  getClientNetworkContext,
  isCustomSentryMonitoringEnabled,
} from '@/site/shared/monitoring/clientMonitoring';
import {
  type RequestError,
  type RequestMetadata,
  stripInternalRequestKeys,
  getRequestType,
  getApiTimeoutMs,
  shouldRetryRequest,
  isRetryableApiError,
} from './requestPolicy';
import { DEFAULT_API_BASE_URL } from './apiEndpoint';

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

export function captureApiError({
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

export function reportRequestError(
  module: string,
  requestConfig: RequestMetadata,
  error: RequestError
) {
  const safeData = stripInternalRequestKeys(requestConfig);
  const lastUrl =
    error?.jacoAttemptMeta?.requestUrl || `${DEFAULT_API_BASE_URL}${module}`;
  const responseStatus = error?.response?.status;
  const errorCode = String(error?.code || '').toUpperCase() || undefined;
  const isRetryable = isRetryableApiError(error);
  if (shouldCaptureApiError(safeData)) {
    captureApiError({
      module,
      requestUrl: lastUrl,
      requestMeta: {
        ...getSafeRequestMeta(safeData),
        ...(requestConfig.__background === true ? { background: true } : {}),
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
}
