import type { ApiResult } from './responses';
import type { ApiModuleFor, ApiRequest } from './requests';
import { isIsolatedSite } from '../routing/tracking';
import qs from 'query-string';
import { hmacSha256Hex } from '@/site/shared/lib/requestDigest';
import { postWithRetry } from './http';
import {
  getRequestType,
  stripInternalRequestKeys,
  type RequestMetadata,
  type RequestError,
} from './requestPolicy';
import { reportRequestError } from './requestDiagnostics';
import { observeRequest } from './observeRequest';
import {
  decodeResponse,
  eventResponse,
  transportFailure,
} from './decodeResponse';

export { apiAddress } from './addressSuggestions';
export {
  beginAuthFlow,
  endAuthFlow,
  getAuthFlowId,
  beginPaymentFlow,
  endPaymentFlow,
  getPaymentFlowId,
  trackPaymentClientEvent,
  trackAuthClientEvent,
} from './requestEvents';
export type { ApiStatus, CatalogCategory, PageData } from './responses';
export type { ApiRequest, ActionRequest } from './requests';

export function api<const R extends ApiRequest>(
  module: ApiModuleFor<NoInfer<R>>,
  data: R
): Promise<ApiResult<R>>;
export function api(module: string, data: RequestMetadata): Promise<unknown> {
  const now = Math.floor(Date.now() / 1000);
  const requestConfig = data && typeof data === 'object' ? data : {};
  const safeData = stripInternalRequestKeys(requestConfig);
  const requestType = getRequestType(safeData);
  if (isIsolatedSite()) {
    if (requestType === 'save_user_actions')
      return Promise.resolve({ st: true });
    // Даже чтение рекомендаций записывает показы в Laravel.
    if (requestType === 'save_user_actions_rec')
      return Promise.resolve({ st: true, recommendations: [], rec_uuid: '' });
  }
  const observer = observeRequest(module, requestType, safeData);
  const { requestData } = observer;
  const payload = { ...requestData, ts: now };
  const bodyStr = qs.stringify(payload);

  // ВАЖНО: ключ подписи попадает в публичный JS-бандл, поэтому валидный sig может
  // вычислить любой скрипт. Это лишь проверка целостности формата запроса клиента,
  // а не секрет, авторизация или защита от ботов. SmartCaptcha и серверный
  // rate-limit на отправке СМС и формах обратной связи отключать нельзя.
  const sig = hmacSha256Hex(now + bodyStr, 'jaco—food');

  const body = qs.stringify({ ...payload, sig });

  return postWithRetry({ module, body, data: requestConfig }).then(
    ({ response }) => {
      const result = decodeResponse(safeData, response.data);
      // Ошибка счётчика не должна превращать созданный заказ в сетевую ошибку.
      try {
        observer.completed(eventResponse(result), response);
      } catch {
        // Ответ уже проверен и остаётся доступен вызывающему коду.
      }
      return result.data;
    },
    (error: RequestError) => {
      try {
        observer.failed(error);
        reportRequestError(module, requestConfig, error);
      } catch {
        // Диагностика не меняет исход запроса.
      }
      return transportFailure(error, requestConfig).data;
    }
  );
}
