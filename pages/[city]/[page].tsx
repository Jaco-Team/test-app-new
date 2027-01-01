import { prepareCityResponse } from '@/site/shared/api/cityPageResponse';
import { loadFooter } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';
import React from 'react';

import { api } from '@/site/shared/api/client';
import CityTextPage from '@/site/pages/documents/ui/CityTextPage';
import { cityTextPageSchema } from '@/site/shared/seo/structuredData';
import { getCookie } from '@/site/shared/routing/getCookie';
import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { catalogRoute } from '@/site/shared/routing/catalogRoute';
import {
  getCityTextPagePresentation,
  normalizeCityPageSlug,
  resolveCityPage,
  rewriteCityRelativeLinks,
} from '@/site/shared/routing/cityPageRoute';

export default function CityPage({
  data1,
  slug,
}: Omit<React.ComponentProps<typeof CityTextPage>, 'presentation'>) {
  return (
    <CityTextPage
      data1={data1}
      slug={slug}
      presentation={getCityTextPagePresentation(slug)}
    />
  );
}

export async function getServerSideProps({
  req,
  res,
  params,
  query,
}: GetServerSidePropsContext) {
  const cacheSuccess = prepareCityResponse(res);

  const route = catalogRoute(
    params?.city ?? query?.city,
    params?.page ?? query?.page
  );
  const cityFromPath = route?.city ?? '';
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';
  const slug = normalizeCityPageSlug(route?.category);

  if (!cityFromPath || !slug) return { notFound: true };

  const resolution = await resolveCityPage({
    city,
    slug,
    loadPage: (cityId, pageSlug) =>
      api('contacts', {
        type: 'get_page_info',
        catalog_mode: 'compact',
        city_id: cityId,
        page: pageSlug,
      }),
  });

  if (resolution.type === 'redirect') {
    return {
      redirect: {
        destination: resolution.destination,
        permanent: resolution.permanent,
      },
    };
  }

  if (resolution.type === 'notFound') {
    return { notFound: true };
  }

  if (resolution.type === 'unavailable') {
    throw new Error('Unable to resolve city page: CMS API unavailable');
  }

  const data1 = resolution.data;
  if (!data1?.page) return { notFound: true };
  const presentation = getCityTextPagePresentation(slug);
  const [footer, headerCategories] = await Promise.all([
    loadFooter(city),
    loadHeaderCategories(city, data1.cats),
  ]);

  const page = presentation.rewriteCityLinks
    ? {
        ...data1.page,
        content: rewriteCityRelativeLinks(data1.page.content, city),
      }
    : data1.page;
  const schema = cityTextPageSchema(
    presentation.canonicalCity ?? city,
    slug,
    page,
    presentation.schemaType
  );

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
      slug,
    },
  };
}
