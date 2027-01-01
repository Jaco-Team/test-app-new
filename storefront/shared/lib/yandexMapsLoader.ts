let ymapsLoadPromise: Promise<boolean> | null = null;

export function buildYandexMapsScriptSrc() {
  const apiKey = process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP || '';
  const suggestKey = process.env.NEXT_PUBLIC_YANDEX_TOKEN_SUGGEST || '';

  return `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(
    apiKey
  )}&lang=ru_RU${
    suggestKey ? `&suggest_apikey=${encodeURIComponent(suggestKey)}` : ''
  }`;
}

export function ensureYMapsLoaded() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }

  if (window.ymaps && typeof window.ymaps.ready === 'function') {
    window.__JACO_YMAPS_FAILED = false;
    return Promise.resolve(true);
  }

  if (ymapsLoadPromise) {
    return ymapsLoadPromise;
  }

  let existing = document.getElementById('ymaps');
  if (existing && window.__JACO_YMAPS_FAILED) {
    existing.remove();
    existing = null;
  }

  window.__JACO_YMAPS_FAILED = false;
  ymapsLoadPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (loaded: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      window.__JACO_YMAPS_FAILED = !loaded;
      if (!loaded) ymapsLoadPromise = null;
      resolve(loaded);
    };
    // Заблокированный запрос иногда не посылает ни load, ни error.
    // После дедлайна кнопка повтора должна создать новый script.
    const deadline = setTimeout(() => finish(false), 12000);
    if (existing) {
      existing.addEventListener('load', () => finish(true), { once: true });
      existing.addEventListener('error', () => finish(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = 'ymaps';
    script.async = true;
    script.src = buildYandexMapsScriptSrc();
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    (document.head || document.documentElement).appendChild(script);
  });

  return ymapsLoadPromise;
}

export function resetYMapsLoaderForTests() {
  ymapsLoadPromise = null;
}
