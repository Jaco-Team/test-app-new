import { loadFooter } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import { api } from '@/site/shared/api/client';
import { getCookie } from '@/site/shared/routing/getCookie';
import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';
import {
  hasCityPage,
  prepareCityResponse,
} from '@/site/shared/api/cityPageResponse';
import { readSbpReturn } from '@/storefront/shared/lib/sbpReturn';

type Section =
  | 'account'
  | 'address'
  | 'profile'
  | 'zakazy'
  | 'promokody'
  | 'cart'
  | 'document';

export async function loadCityPage(
  { req, res, query, resolvedUrl }: GetServerSidePropsContext,
  section: Section
) {
  const cacheSuccess = prepareCityResponse(res);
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
  const params = {
    type: 'get_page_info',
    city_id: city,
    catalog_mode: 'compact',
  } as const;
  const returning =
    section === 'zakazy' && readSbpReturn(query, resolvedUrl).requested;
  try {
    const [data, footer] = await Promise.all([
      api(moduleName, { ...params, page }),
      loadFooter(city),
    ]);
    if (hasCityPage(data)) {
      const headerCategories = await loadHeaderCategories(city, data.cats);
      if (!returning) cacheSuccess(footer);
      return {
        props: {
          data1: { ...data, links: footer?.page || {}, city, headerCategories },
        },
      };
    }
    if (!returning) return { notFound: true };
  } catch (error) {
    if (!returning) throw error;
  }

  // Шапка монтирует обработчик возврата. Даже без CMS сохраняем страницу
  // и исходную строку запроса до проверки заказа по сессии пользователя.
  return {
    props: {
      data1: {
        city,
        page: { title: 'История заказов', robots: 'noindex, nofollow' },
        links: {},
        headerCategories: [],
      },
    },
  };
}
