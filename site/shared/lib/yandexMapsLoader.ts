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

  const existing = document.getElementById('ymaps');
  if (existing && window.__JACO_YMAPS_FAILED !== true) {
    ymapsLoadPromise = new Promise((resolve) => {
      const onLoad = () => {
        window.__JACO_YMAPS_FAILED = false;
        resolve(true);
      };
      const onError = () => {
        window.__JACO_YMAPS_FAILED = true;
        ymapsLoadPromise = null;
        resolve(false);
      };
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
    });
    return ymapsLoadPromise;
  }

  if (existing && window.__JACO_YMAPS_FAILED === true) {
    existing.remove();
  }

  window.__JACO_YMAPS_FAILED = false;

  ymapsLoadPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.id = 'ymaps';
    script.async = true;
    script.src = buildYandexMapsScriptSrc();
    script.onload = () => {
      window.__JACO_YMAPS_FAILED = false;
      resolve(true);
    };
    script.onerror = () => {
      window.__JACO_YMAPS_FAILED = true;
      ymapsLoadPromise = null;
      resolve(false);
    };
    (document.head || document.documentElement).appendChild(script);
  });

  return ymapsLoadPromise;
}

export function resetYMapsLoaderForTests() {
  ymapsLoadPromise = null;
}
