import {
  cmsAvailable,
  hasCityPage,
  prepareCityResponse,
  requireCmsData,
} from '@/site/shared/api/cityPageResponse';
import { loadFooter } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import {
  useCityPage,
  type CityPageProps,
} from '@/site/features/city/model/useCityPage';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';
import React from 'react';
import Link from 'next/link';
import Meta from '@/site/shared/ui/Meta';
import { normalizeSitemap } from '@/storefront/pages/sitemap/model/normalizeSitemap';
import { SitemapView } from '@/storefront/pages/sitemap/ui/SitemapView';

import { roboto } from '@/storefront/shared/ui/Font';
import { api } from '@/site/shared/api/client';

import Footer from '@/site/widgets/footer/ui/Footer';

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';

export default React.memo(function SiteMap(
  props: CityPageProps<{ sitemap: ReturnType<typeof normalizeSitemap> }>
) {
  const { city, page, links, sitemap } = props.data1;
  useCityPage(props.data1, 'sitemap');

  return (
    <div className={roboto.variable}>
      <Meta
        title={page?.title}
        description={page?.description}
        robots={page?.robots}
      >
        <SitemapView
          city={city}
          title={page?.page_h}
          Link={Link}
          {...sitemap}
        />
      </Meta>

      <Footer cityName={city} links={links} active_page={'sitemap'} />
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

  const data1 = await api('home', {
    type: 'get_page_info',
    catalog_mode: 'compact',
    city_id: city,
    page: 'sitemap',
  });

  if (!hasCityPage(data1)) return { notFound: true };

  const [sitemap, promotions, footer, headerCategories] = await Promise.all([
    api('home', { type: 'get_sitemap', city_id: city }),
    api('home', { type: 'get_banners', city_id: city, token: null }),
    loadFooter(city),
    loadHeaderCategories(city, data1.cats),
  ]);

  requireCmsData(
    cmsAvailable(sitemap) &&
      (Array.isArray(sitemap.pages) || Array.isArray(sitemap.category)) &&
      cmsAvailable(promotions) &&
      'banners' in promotions
  );

  // В клиентский HTML передаём только названия и ссылки, без содержимого баннеров.
  const tree = normalizeSitemap({
    pages: sitemap?.pages,
    category: sitemap?.category,
    promotions: promotions?.banners,
  });

  cacheSuccess(footer);
  return {
    props: {
      data1: {
        ...data1,
        city,
        page: data1.page,
        links: footer?.page ?? {},
        headerCategories,
        sitemap: tree,
      },
    },
  };
}
