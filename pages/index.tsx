import type { GetServerSidePropsContext } from 'next';
import { api } from '@/site/shared/api/client';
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
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );

  const [data, footer] = await Promise.all([
    api('home', { type: 'get_page_info', city_id: -1, page: '/' }),
    api('contacts', {
      type: 'get_page_info',
      city_id: 'togliatti',
      page: 'info',
    }),
  ]);
  const page = data?.page && typeof data.page === 'object' ? data.page : null;

  return {
    props: {
      page,
      initialSearch,
      schema: schemaGraph(
        organizationSchema(footer?.page ?? {}, page ?? {}),
        websiteSchema(page ?? {})
      ),
    },
  };
}
