import { CONSENT_COOKIE, VISIT_COOKIES, parseCookieConsent } from '../../../utils/cookieConsentRecord';

export default function cleanup(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const choice = parseCookieConsent(req.cookies[CONSENT_COOKIE]);
  const remove = [];
  if (!choice?.analytics) remove.push(...VISIT_COOKIES);
  if (!choice?.advertising) remove.push('isSpecialUser');
  if (remove.length) res.setHeader('Set-Cookie', remove.map(name => name + '=; Path=/; Max-Age=0; SameSite=Lax'));
  res.status(204).end();
}
