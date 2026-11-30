function documentUrl(template, city) {
  if (!template) return null;
  const citySlug = /^[a-z0-9-]+$/.test(city || '') ? city : 'togliatti';
  const url = template.trim().replaceAll('{city}', citySlug);
  if (/^\/(?![/\\])/.test(url) || /^https:\/\/[^/]/i.test(url)) return url;
  return null;
}

export function getConsentDocumentLinks(city) {
  return {
    cookiePolicy: documentUrl(
      process.env.NEXT_PUBLIC_COOKIE_POLICY_URL || 'https://jacofood.ru/togliatti/politika-legal',
      city
    ),
    cookieProcessing: documentUrl(
      process.env.NEXT_PUBLIC_COOKIE_PROCESSING_CONSENT_URL || 'https://jacofood.ru/togliatti/legal',
      city
    ),
    mailing: documentUrl(
      process.env.NEXT_PUBLIC_MAILING_CONSENT_URL || 'https://jacofood.ru/togliatti/legal',
      city
    ),
  };
}
