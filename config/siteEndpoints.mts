// В production Next подставляет публичные URL в код браузера во время сборки.
export function assertSiteEndpoints(env: Record<string, string | undefined>) {
  for (const key of [
    'NEXT_PUBLIC_SITE_API_BASE_URL',
    'NEXT_PUBLIC_CAFE_REVIEW_API_URL',
  ]) {
    const raw = env[key]?.trim();
    if (!raw || !URL.canParse(raw))
      throw new Error(`Укажите полный URL в ${key}`);
    const url = new URL(raw);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error(`Недопустимый URL в ${key}`);
  }
}
