import { CONSENT_COOKIE, VISIT_COOKIES } from './cookieConsentRecord';

export function setPageCacheHeaders(req, res) {
  // Даже общий HTML может содержать индивидуальные Set-Cookie, выданные Proxy.
  const names = [CONSENT_COOKIE, 'isSpecialUser', ...VISIT_COOKIES];
  const individual = names.some(name => req?.cookies?.[name] !== undefined);
  res.setHeader('Cache-Control', individual
    ? 'private, no-store'
    : 'public, s-maxage=60, stale-while-revalidate=60');
  const vary = String(res.getHeader?.('Vary') || '').split(',').map(value => value.trim()).filter(Boolean);
  if (!vary.includes('*') && !vary.some(name => name.toLowerCase() === 'cookie')) {
    res.setHeader('Vary', [...vary, 'Cookie'].join(', '));
  }
}
