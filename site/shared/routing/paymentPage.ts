// Подходит для шаблона Pages Router, адреса браузера и абсолютного URL.
// Используется и в скрипте Umami до загрузки React, без внешних зависимостей.
export function isOnlyPayPagePath(path?: string) {
  return Boolean(
    path &&
    /^(?:https?:\/\/[^/?#]+)?\/[^/?#]+\/only_pay_page\/?(?:[?#]|$)/i.test(path)
  );
}
