import { api } from '@/site/shared/api/client';
import { getVisitIds, trackUmami } from '@/site/shared/analytics/umami';
import { checkoutIdFor } from '@/site/shared/lib/checkoutIdentity';

type CheckoutStep = {
  checkoutId?: string;
  typeOrder?: string;
  payment?: string;
  reason?: string;
};
const clean = (value: unknown) =>
  String(value ?? '')
    .replace(/[|=<>"'{}[\]\s]+/g, ' ')
    .trim()
    .slice(0, 160);

export function checkoutStepData(
  step: string,
  { checkoutId, typeOrder, payment, reason }: CheckoutStep = {}
) {
  return Object.entries({
    step,
    checkout_id: checkoutId,
    type: typeOrder,
    pay: payment,
    reason,
    ...getVisitIds(),
  })
    .map(([key, value]) => [key, clean(value)])
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}=${value}`)
    .join('|');
}

/** Шаг оформления в site_events, описание — docs/checkout-steps.md. Сбой записи не мешает заказу. */
export async function trackCheckoutStep(
  step: string,
  {
    token,
    city,
    ...details
  }: CheckoutStep & { token?: string; city?: string } = {}
) {
  try {
    const checkoutId = details.checkoutId || checkoutIdFor(city ?? '');
    if (step === 'opened' && checkoutId) {
      trackUmami(
        'checkout_opened',
        { checkout_id: checkoutId },
        { onTrackerLoad: true }
      );
    }
    await api('profile', {
      type: 'save_user_actions',
      user_id: token || '',
      user_token: '',
      city_id: city || '',
      event: 'checkout_step',
      data: checkoutStepData(step, { ...details, checkoutId }),
    });
  } catch {
    // Аналитика необязательна.
  }
}
