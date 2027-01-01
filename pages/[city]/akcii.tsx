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
import { useHomeStore } from '@/site/entities/session';
import type { Banner } from '@/site/entities/session/types';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';
import { useEffect } from 'react';

import AkciiPage from '@/site/pages/promotions/ui/PromotionsPage';

import Footer from '@/site/widgets/footer/ui/Footer';
import StructuredData from '@/site/shared/ui/StructuredData';
import {
  breadcrumbSchema,
  promotionListSchema,
  schemaGraph,
} from '@/site/shared/seo/structuredData';

import { roboto } from '@/storefront/shared/ui/Font';
import { api } from '@/site/shared/api/client';

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';

export default function Akcii(props: CityPageProps & { banners?: Banner[] }) {
  const { city, page, links, all_items } = props.data1;
  useCityPage(props.data1, 'akcii');
  useEffect(() => {
    useHomeStore.getState().getItemsCat('home', city);
  }, [city]);

  return (
    <div className={roboto.variable}>
      <AkciiPage
        page={page}
        city={city}
        allItems={all_items}
        initialBanners={props.banners}
      />
      <StructuredData data={props.data1.schema} />

      <Footer cityName={city} links={links} />
    </div>
  );
}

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

  const data1 = await api('akcii', {
    type: 'get_page_info',
    city_id: city,
    page: 'akcii',
  });

  if (!hasCityPage(data1)) return { notFound: true };

  const [footer, bannerResponse, headerCategories] = await Promise.all([
    loadFooter(city),
    api('home', { type: 'get_banners', city_id: city, token: '' }),
    loadHeaderCategories(city, data1.cats),
  ]);

  requireCmsData(
    cmsAvailable(bannerResponse) && Array.isArray(bannerResponse.banners)
  );
  data1.links = footer?.page || {};
  data1.city = city;
  const banners = bannerResponse.banners.filter(
    (banner) =>
      Number(banner?.is_active) === 1 && Number(banner?.is_active_actii) === 1
  );
  data1.schema = schemaGraph(
    promotionListSchema(city, banners),
    breadcrumbSchema(city, [{ name: 'Акции', path: '/akcii' }])
  );

  data1.headerCategories = headerCategories;

  cacheSuccess(footer);
  return { props: { data1, banners } };
}
