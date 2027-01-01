// Проверяем оба адреса до первого запроса. Для SSR в Docker может
// использоваться другой хост, например host.docker.internal.
export function testApiUrl(env: Record<string, string | undefined>) {
  const base = env.SITE_API_TEST_BASE_URL?.trim();
  if (!base)
    throw new Error(
      'Для проверки образа требуется SITE_API_TEST_BASE_URL тестового Laravel'
    );
  for (const [name, raw] of [
    ['SITE_API_TEST_BASE_URL', base],
    ['SITE_API_TEST_INTERNAL_URL', env.SITE_API_TEST_INTERNAL_URL],
  ] as const) {
    if (!raw) continue;
    const url = URL.canParse(raw) ? new URL(raw) : null;
    if (
      !url ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      /[?#]/.test(raw) ||
      /(^|\.)(jacochef|jacofood)\.ru\.*$/i.test(url.hostname)
    )
      throw new Error(
        `В ${name} нужен адрес тестового API без учётных данных и параметров`
      );
  }
  return base.replace(/\/+$/, '') + '/';
}
