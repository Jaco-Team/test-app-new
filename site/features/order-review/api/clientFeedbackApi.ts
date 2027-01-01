import type { OrderReviewResponse } from '@/storefront/features/order-review';
import { api, type ApiStatus } from '@/site/shared/api/client';

interface ReviewRequest {
  pointId: number;
  orderId: number;
  token: string;
}

function assertSuccessfulResponse<T extends ApiStatus>(result: T) {
  if (!result || result.st !== true) {
    throw new Error(result?.text || 'Не удалось выполнить запрос');
  }

  return result;
}

export async function getClientFeedbackForm({
  pointId,
  orderId,
  token,
}: ReviewRequest) {
  const result = await api('client_feedback', {
    type: 'get_form',
    point_id: pointId,
    order_id: orderId,
    token,
    __preserveErrorText: true,
  });

  return assertSuccessfulResponse(result);
}

export async function submitClientFeedback({
  pointId,
  orderId,
  responses,
  token,
}: ReviewRequest & { responses: OrderReviewResponse[] }) {
  const result = await api('client_feedback', {
    type: 'submit_feedback',
    point_id: pointId,
    order_id: orderId,
    responses: JSON.stringify(responses),
    token,
    __disableRetry: true,
    __preserveErrorText: true,
  });

  return assertSuccessfulResponse(result);
}
