// Кэш процесса Next объединяет одновременные запросы к Шефу. Значение null —
// подтверждённое отсутствие настройки, поэтому его можно отличить от сбоя сети.
const DEFAULT_URL = 'https://apichef2.jacochef.ru/api/v1/recommendations/site-mode';

export function createRecommendationModeReader() {
  let cached = 'off';
  let expires = 0;
  let pending;

  return async function readMode() {
    if (Date.now() < expires) return cached;
    if (!pending) {
      pending = (async () => {
        try {
          const response = await fetch(process.env.SITE_RECOMMENDATIONS_MODE_URL || DEFAULT_URL, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(500),
            redirect: 'error',
          });
          if (!response.ok) throw new Error('mode unavailable');
          const data = await response.json();
          if (data?.st !== true || ![null, 'off', 'experiment', 'always'].includes(data.mode)) {
            throw new Error('unexpected mode');
          }
          cached = data.mode;
          expires = Date.now() + 30000;
        } catch {
          // Не набираем когорту по просроченному решению и не задерживаем повторно каждую страницу.
          if (cached !== 'always') cached = 'off';
          expires = Date.now() + 5000;
        } finally {
          pending = undefined;
        }
        return cached;
      })();
    }
    return pending;
  };
}

export const readServerRecommendationMode = createRecommendationModeReader();
