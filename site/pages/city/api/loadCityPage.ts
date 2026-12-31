import { loadFooter } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import { api } from '@/site/shared/api/client';
import { getCookie } from '@/site/shared/routing/getCookie';
import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';

type Section =
  | 'account'
  | 'address'
  | 'profile'
  | 'zakazy'
  | 'promokody'
  | 'cart'
  | 'document';

export async function loadCityPage(
  { req, res, query }: GetServerSidePropsContext,
  section: Section
) {
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );
  const city = normalizeCity(query.city);
  if (!city) {
    const saved = normalizeCity(getCookie(req, 'city')) || 'togliatti';
    const destination =
      '/' + saved + (section === 'document' ? '/document' : '');
    return { redirect: { destination, permanent: false } };
  }

  const page =
    section === 'account' || section === 'address'
      ? 'profile'
      : section === 'document'
        ? 'about'
        : section;
  const moduleName = page === 'about' || page === 'cart' ? 'contacts' : page;
  const params = { type: 'get_page_info' as const, city_id: city };
  const [data, footer] = await Promise.all([
    api(moduleName, { ...params, page }),
    loadFooter(city),
  ]);
  if (!data?.page)
    return { redirect: { destination: '/' + city, permanent: false } };
  const headerCategories = await loadHeaderCategories(city, data.cats);
  return {
    props: {
      data1: { ...data, links: footer?.page || {}, city, headerCategories },
    },
  };
}
