import type { AlertPort } from './ports';
import * as Sentry from '@sentry/nextjs';
import type { ApiStatus } from '@/site/shared/api/client';
import type { UserProfile } from './contracts';

export function showCheckoutApiError(
  stores: AlertPort,
  response: ApiStatus | null,
  fallbackText: string
) {
  const text =
    response?.st === false && response?.text ? response.text : fallbackText;

  stores.header.getState().setActiveModalAlert(true, text, false);
}

export function syncSentryUser(
  user: UserProfile | null,
  city: string | null = null
) {
  if (!user?.id) {
    Sentry.setUser(null);
    Sentry.setTag('auth_state', 'guest');
    Sentry.setContext('account', {
      authState: 'guest',
    });

    if (city != null) {
      Sentry.setTag('city_id', String(city));
    }

    return;
  }

  Sentry.setUser({
    id: String(user.id),
  });
  Sentry.setTag('auth_state', 'authorized');

  if (city != null) {
    Sentry.setTag('city_id', String(city));
  }

  Sentry.setContext('account', {
    authState: 'authorized',
    hasEmail: Boolean(user.mail),
    hasBirthday: Boolean(
      user.date_bir_full || (user.date_bir_d && user.date_bir_m)
    ),
    marketingOptIn: Number(user.spam) === 1,
  });
}
