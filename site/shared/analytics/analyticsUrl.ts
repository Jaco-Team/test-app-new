// Тело функции также вкладывается в before-send Umami до загрузки React.
// Все зависимости должны оставаться внутри неё.
export function analyticsUrl(raw?: string, origin = 'https://jacofood.ru') {
  if (!raw) return '';
  try {
    const url = new URL(raw, origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    url.username = '';
    url.password = '';
    url.hash = '';
    const feedback = url.pathname.match(/^\/feedback\/(stars|emoji)(?:\/|$)/i);
    if (feedback) {
      url.pathname = '/feedback/' + feedback[1].toLowerCase();
      url.search = '';
    } else {
      for (const key of Array.from(url.searchParams.keys())) {
        if (
          /^(?:token|access_token|refresh_token|reset_token|code|phone|number|email|sig|password|pwd)$/i.test(
            key
          )
        ) {
          url.searchParams.delete(key);
        }
      }
    }
    return raw.startsWith('/') ? url.pathname + url.search : url.toString();
  } catch {
    return '';
  }
}
