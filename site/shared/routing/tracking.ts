// Подходит для шаблона Pages Router, адреса браузера и абсолютного URL.
// Используется и в скрипте Umami до загрузки React, без внешних зависимостей.
// Для HTML ошибки Next может подставить /404 или /_error вместо адреса
// с токеном. В таком документе также не загружаем сторонние счётчики.
export function isTrackingRestrictedPage(path?: string) {
  return Boolean(
    path &&
    /^(?:https?:\/\/[^/?#]+)?\/(?:[^/?#]+\/only_pay_page\/?|feedback\/(?:stars|emoji)(?:\/[^?#]*)?|404|500|_error)(?:[?#]|$)/i.test(
      path
    )
  );
}

// Проверки SDK с заглушками могут явно разрешить аналитику в тесте.
// В локальном Next и тестовом образе внешние сервисы отключены.
export function isIsolatedSite() {
  if (process.env.NODE_ENV === 'production')
    return process.env.NEXT_PUBLIC_SITE_ISOLATED === 'true';
  return (
    typeof process === 'undefined' ||
    process.env.NODE_ENV === 'development' ||
    process.env.NEXT_PUBLIC_SITE_ISOLATED === 'true'
  );
}
