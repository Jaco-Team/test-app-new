// Кэш процесса Next объединяет одновременные запросы к Шефу. Значение null —
// подтверждённое отсутствие настройки, поэтому его можно отличить от сбоя сети.
const DEFAULT_URL =
  'https://apichef2.jacochef.ru/api/v1/recommendations/site-mode';

export function createRecommendationModeReader() {
  type RecommendationMode = 'off' | 'always' | 'experiment' | null;
  let cached: RecommendationMode = 'off';
  let expires = 0;
  let pending: Promise<RecommendationMode> | undefined;

  return async function readMode() {
    if (Date.now() < expires) return cached;
    if (!pending) {
      pending = (async () => {
        try {
          const response = await fetch(
            process.env.SITE_RECOMMENDATIONS_MODE_URL ||
              (process.env.NODE_ENV === 'production'
                ? DEFAULT_URL
                : 'http://localhost:8080/recommendations/site-mode'),
            {
              headers: { Accept: 'application/json' },
              signal: AbortSignal.timeout(500),
              redirect: 'error',
            }
          );
          if (!response.ok) throw new Error('mode unavailable');
          const data: unknown = await response.json();
          if (
            !data ||
            typeof data !== 'object' ||
            !('st' in data) ||
            data.st !== true ||
            !('mode' in data) ||
            (data.mode !== null &&
              data.mode !== 'off' &&
              data.mode !== 'experiment' &&
              data.mode !== 'always')
          ) {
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
