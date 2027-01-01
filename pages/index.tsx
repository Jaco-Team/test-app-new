import type { GetServerSidePropsContext } from 'next';
import { api } from '@/site/shared/api/client';
import {
  hasCityPage,
  prepareCityResponse,
} from '@/site/shared/api/cityPageResponse';
import {
  organizationSchema,
  schemaGraph,
  websiteSchema,
} from '@/site/shared/seo/structuredData';

export { default } from '@/site/pages/city/ui/CitySelectionPage';

export async function getServerSideProps({
  res,
  resolvedUrl = '/',
}: GetServerSidePropsContext) {
  const queryStart = resolvedUrl.indexOf('?');
  const initialSearch = queryStart === -1 ? '' : resolvedUrl.slice(queryStart);
  const cacheSuccess = prepareCityResponse(res);

  const [data, footer] = await Promise.all([
    api('home', {
      type: 'get_page_info',
      catalog_mode: 'none',
      city_id: -1,
      page: '/',
    }),
    api('contacts', {
      type: 'get_page_info',
      catalog_mode: 'none',
      city_id: 'togliatti',
      page: 'info',
    }),
  ]);
  const page = hasCityPage(data) ? data.page : null;
  const schema = schemaGraph(
    organizationSchema(footer?.page ?? {}, page ?? {}),
    websiteSchema(page ?? {})
  );

  if (page && !initialSearch) cacheSuccess(footer);
  return {
    props: { page, initialSearch, schema },
  };
}
