// Формат читают и Next Proxy на первом запросе, и браузер до запуска счётчиков.
export const CONSENT_COOKIE = 'jaco_cookie_choice';
const configuredVersion = process.env.NEXT_PUBLIC_COOKIE_CONSENT_VERSION || '1';
export const CONSENT_VERSION = /^[\w.-]{1,64}$/.test(configuredVersion) ? configuredVersion : '1';
const configuredDays = Number(process.env.NEXT_PUBLIC_COOKIE_CONSENT_DAYS);
export const CONSENT_SECONDS = (Number.isSafeInteger(configuredDays) && configuredDays > 0
  ? configuredDays : 180) * 86400;

export const VISIT_COOKIES = ['vid', 'sid', 'sid_ts', 'sid_lp'];
export const CATEGORIES = ['analytics', 'advertising'];

export function parseCookieConsent(value, now = Date.now()) {
  if (typeof value !== 'string' || !value) return null;
  const [version, time, flags, analyticsDenial, advertisingDenial, ...extra] = value.split('~');
  const chosenAt = Number(time);
  const expiresAt = chosenAt + CONSENT_SECONDS * 1000;
  if (version !== CONSENT_VERSION || extra.length || !/^[01]{2}$/.test(flags) ||
      ![time, analyticsDenial, advertisingDenial].every(raw => /^\d+$/.test(raw)) ||
      !Number.isSafeInteger(chosenAt) || chosenAt <= 0 || chosenAt > now + 60000 || expiresAt <= now) return null;

  const deniedAt = { analytics: Number(analyticsDenial), advertising: Number(advertisingDenial) };
  for (const [index, name] of CATEGORIES.entries()) {
    if (!Number.isSafeInteger(deniedAt[name]) || deniedAt[name] < 0 || deniedAt[name] > chosenAt ||
        (flags[index] === '0' && deniedAt[name] !== chosenAt)) return null;
  }
  return { analytics: flags[0] === '1', advertising: flags[1] === '1', chosenAt, expiresAt, deniedAt };
}

export function serializeCookieConsent(choice, previous, now = Date.now()) {
  const chosenAt = Math.max(now, (previous?.chosenAt || 0) + 1);
  const flags = CATEGORIES.map(name => choice[name] ? '1' : '0').join('');
  const deniedAt = CATEGORIES.map(name => choice[name] ? previous?.deniedAt[name] || 0 : chosenAt);
  return [CONSENT_VERSION, chosenAt, flags, ...deniedAt].join('~');
}
