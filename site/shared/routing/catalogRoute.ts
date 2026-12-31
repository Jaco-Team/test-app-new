import { normalizeCity } from './normalizeCity';

// Города действующего клиентского каталога. Технические пути не являются городами.
const CATALOG_CITIES = new Set(['samara', 'togliatti']);

export function catalogRoute(cityValue: unknown, categoryValue: unknown) {
  if (typeof cityValue !== 'string' || typeof categoryValue !== 'string')
    return null;
  const city = normalizeCity(cityValue);
  const category = categoryValue.trim().toLowerCase();
  // В CMS есть текст ошибки, но /{city}/404 должен вернуть настоящий HTTP 404.
  if (category === '404') return null;
  if (
    !CATALOG_CITIES.has(city) ||
    !/^[a-z0-9][a-z0-9_-]{0,190}$/.test(category)
  ) {
    return null;
  }
  return { city, category };
}
