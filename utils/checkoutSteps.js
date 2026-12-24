import { api } from '@/components/api';
import { getVisitIds } from '@/utils/umami';

const clean = (value) =>
  String(value ?? '')
    .replace(/[|=<>"'{}[\]\s]+/g, ' ')
    .trim()
    .slice(0, 160);

export function checkoutStepData(step, { typeOrder, payment, reason } = {}) {
  return Object.entries({
    step,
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
    await api('profile', {
      type: 'save_user_actions',
      user_id: token || '',
      user_token: '',
      city_id: city || '',
      event: 'checkout_step',
      data: checkoutStepData(step, details),
    });
  } catch {
    // Аналитика необязательна.
  }
}
