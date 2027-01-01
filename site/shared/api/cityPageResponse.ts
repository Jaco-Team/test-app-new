import type { GetServerSidePropsContext } from 'next';

function isResponse(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function cmsAvailable(data: unknown) {
  return isResponse(data) && data.st !== false && !data.transport_error;
}

// Только явный page: null означает, что страницы нет в CMS.
export function cityPageStatus(data: { page?: unknown } | null | undefined) {
  if (!data || !cmsAvailable(data)) return 'unavailable';
  if (data.page === null) return 'notFound';
  return isResponse(data.page) ? 'available' : 'unavailable';
}

export function requireCmsData(available: boolean): asserts available {
  if (!available)
    throw new Error('Unable to resolve city page: CMS API unavailable');
}

export function hasCityPage<T extends { page?: unknown }>(
  data: T
): data is T & { page: NonNullable<T['page']> } {
  const status = cityPageStatus(data);
  requireCmsData(status !== 'unavailable');
  return status === 'available';
}

// Закрываем кэш и для исключений во время загрузки. Открываем только
// перед возвратом готовой страницы, если её дополнительные данные доступны.
export function prepareCityResponse(res: GetServerSidePropsContext['res']) {
  res.setHeader('Cache-Control', 'no-store');
  return function cacheSuccess(...dependencies: unknown[]) {
    if (dependencies.every(cmsAvailable))
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=60, stale-while-revalidate=60'
      );
  };
}
