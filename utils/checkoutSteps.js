import { api } from '@/components/api';
import { getVisitIds, trackUmami } from '@/utils/umami';
import { checkoutIdFor } from './checkoutIdentity';

const clean = (value) =>
  String(value ?? '')
    .replace(/[|=<>"'{}[\]\s]+/g, ' ')
    .trim()
    .slice(0, 160);

export function checkoutStepData(
  step,
  { checkoutId, typeOrder, payment, reason } = {}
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
  step,
  { token, city, ...details } = {}
) {
  try {
    const checkoutId = details.checkoutId || checkoutIdFor(city);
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
