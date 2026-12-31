import type { CatalogCategory } from './client';
import { loadCatalog } from './publicCityData';

const CACHE_MS = 60_000;
const cache = new Map<
  string,
  { expiresAt: number; promise: Promise<CatalogCategory[] | null> }
>();

export async function loadHeaderCategories(
  city: string,
  fallback: CatalogCategory[] = []
) {
  if (!city) return fallback;

  const cached = cache.get(city);
  if (cached && cached.expiresAt > Date.now()) {
    return (await cached.promise) || fallback;
  }

  const promise = loadCatalog(city)
    .then((response) =>
      Array.isArray(response?.main_cat) && response.main_cat.length > 0
        ? response.main_cat
        : null
    )
    .catch((): null => null);

  cache.set(city, { promise, expiresAt: Date.now() + CACHE_MS });
  const categories = await promise;

  if (!categories && cache.get(city)?.promise === promise) cache.delete(city);
  return categories || fallback;
}
