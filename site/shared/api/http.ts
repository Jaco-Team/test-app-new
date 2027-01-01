import axios from 'axios';
import * as Sentry from '@sentry/nextjs';
import { DEFAULT_API_BASE_URL } from './apiEndpoint';
import {
  type RequestError,
  type AttemptMetadata,
  type RequestMetadata,
  getApiTimeoutMs,
  shouldRetryRequest,
  getRetryAttempts,
  isRetryableApiError,
} from './requestPolicy';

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

export async function postWithRetry({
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
      const response = await axios.post<unknown>(requestUrl, body, {
        timeout: requestTimeout,
      });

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
