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
import type { Banner, Tag } from '@/site/entities/session/types';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';
import { useEffect } from 'react';

import AkciiPage from '@/site/pages/promotions/ui/PromotionsPage';

import Footer from '@/site/widgets/footer/ui/Footer';
import StructuredData from '@/site/shared/ui/StructuredData';
import {
  breadcrumbSchema,
  promotionPath,
  promotionSchema,
  schemaGraph,
} from '@/site/shared/seo/structuredData';

import { roboto } from '@/storefront/shared/ui/Font';
import { api } from '@/site/shared/api/client';

const this_module = 'akcii';

const NOINDEX_PROMOTION_CITIES = new Set(['samara', 'togliatti']);
const NOINDEX_PROMOTION_SLUGS = new Set([
  'novinkileto26',
  'pizzileto26',
  'okinavaleto2026',
  'salatroll2026',
]);

const shouldNoindexPromotion = (city: unknown, name: unknown) =>
  NOINDEX_PROMOTION_CITIES.has(
    String(city || '')
      .trim()
      .toLowerCase()
  ) &&
  NOINDEX_PROMOTION_SLUGS.has(
    String(name || '')
      .trim()
      .toLowerCase()
  );

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';

export default function Home(
  props: CityPageProps<{ act_name: string; tags: Tag[] }> & {
    json: { banner: Banner };
  }
) {
  const { city, page, links, all_items, tags, act_name } = props.data1;
  useCityPage(props.data1, 'akcii');
  useEffect(() => {
    useHomeStore.getState().getItemsCat('home', city);
  }, [city]);
  useEffect(() => {
    useHomeStore.getState().setAllTags(tags);
    if (city && act_name)
      useHomeStore.getState().getOneBanner('home', city, act_name);
    const timer = window.setTimeout(() => window.scrollTo(0, 0), 100);
    return () => window.clearTimeout(timer);
  }, [city, act_name, tags]);

  return (
    <div className={roboto.variable}>
      <AkciiPage
        page={{ ...page, is_one_actia: true }}
        city={city}
        allItems={all_items}
        banner={props.json.banner}
      />
      <StructuredData data={props.data1.schema} />

      <Footer cityName={city} active_page={this_module} links={links} />
    </div>
  );
}

export async function getServerSideProps({
  req,
  res,
  query,
}: GetServerSidePropsContext) {
  const cacheSuccess = prepareCityResponse(res);

  // city
  const cityFromPath = normalizeCity(query?.city);
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';

  // если в урле нет города / он null — на главную города
  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  // name акции
  const actName = String(query?.name || '').trim();

  // страница "акции"
  const data1 = await api('home', {
    type: 'get_page_info',
    city_id: city,
    page: 'akcii',
  });

  if (!hasCityPage(data1)) return { notFound: true };

  // баннер конкретной акции
  const json = await api('home', {
    type: 'get_banner_one',
    city_id: city,
    name: actName,
    token: null,
  });

  requireCmsData(cmsAvailable(json) && 'banner' in json);
  // если баннер не найден — на список акций
  if (!json?.banner) {
    return { redirect: { destination: `/${city}/akcii`, permanent: false } };
  }

  // футер
  const [footer, headerCategories] = await Promise.all([
    loadFooter(city),
    loadHeaderCategories(city, data1.cats),
  ]);

  data1.links = footer?.page || {};
  data1.city = city;
  data1.act_name = actName;

  if (shouldNoindexPromotion(city, actName)) {
    data1.page = {
      ...data1.page,
      robots: 'noindex, nofollow',
    };
  }

  const promotion = promotionSchema(
    city,
    json.banner,
    Boolean(data1.page?.robots)
  );
  // Скрытые и неиндексируемые акции остаются без разметки, в том числе без крошек.
  data1.schema = promotion
    ? schemaGraph(
        promotion,
        breadcrumbSchema(city, [
          { name: 'Акции', path: '/akcii' },
          {
            name: json.banner?.title,
            path: promotionPath(json.banner.link),
          },
        ])
      )
    : null;

  data1.headerCategories = headerCategories;

  cacheSuccess(footer);
  return { props: { data1, json } };
}
