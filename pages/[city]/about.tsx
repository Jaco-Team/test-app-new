import {
  hasCityPage,
  prepareCityResponse,
} from '@/site/shared/api/cityPageResponse';
import { loadFooter } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import {
  useCityPage,
  type CityPageProps,
} from '@/site/features/city/model/useCityPage';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';
import React from 'react';

import Footer from '@/site/widgets/footer/ui/Footer';
import Meta from '@/site/shared/ui/Meta';
import StructuredData from '@/site/shared/ui/StructuredData';
import { AboutContent } from '@/storefront/pages/about/ui/AboutContent';
import {
  breadcrumbSchema,
  schemaGraph,
  webPageSchema,
} from '@/site/shared/seo/structuredData';

import { roboto } from '@/storefront/shared/ui/Font';
import { api } from '@/site/shared/api/client';

const this_module = 'contacts';

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';

export default React.memo(function About(props: CityPageProps) {
  const { city, page, links, schema } = props.data1;
  useCityPage(props.data1, 'about');

  return (
    <div className={roboto.variable}>
      <Meta
        title={page?.title ?? ''}
        description={page?.description ?? ''}
        robots={page?.robots}
      >
        <AboutContent city={city} title={page?.page_h} sectionPrefix="" />
      </Meta>
      <StructuredData data={schema} />

      <Footer cityName={city} active_page={'about'} links={links} />
    </div>
  );
});

export async function getServerSideProps({
  req,
  res,
  query,
}: GetServerSidePropsContext) {
  const cacheSuccess = prepareCityResponse(res);

  const cityFromPath = normalizeCity(query?.city);
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';

  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const data1 = await api(this_module, {
    type: 'get_page_info',
    catalog_mode: 'compact',
    city_id: city,
    page: 'about',
  });

  if (!hasCityPage(data1)) return { notFound: true };

  const [footer, headerCategories] = await Promise.all([
    loadFooter(city),
    loadHeaderCategories(city, data1.cats),
  ]);

  const schema = schemaGraph(
    webPageSchema(city, 'about', data1.page, 'AboutPage'),
    breadcrumbSchema(city, [
      { name: data1.page?.page_h || 'О компании', path: '/about' },
    ])
  );

  // Текст и фотографии остаются в AboutContent. Старый HTML из CMS клиенту не нужен.
  const { page_h = '', title = '', description = '', robots = '' } = data1.page;
  const page = { page_h, title, description, robots };

  cacheSuccess(footer);
  return {
    props: {
      data1: {
        ...data1,
        city,
        page,
        links: footer?.page ?? {},
        headerCategories,
        schema,
      },
    },
  };
}
