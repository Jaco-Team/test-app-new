import {
  loadCatalog,
  loadFooter,
  loadLocations,
} from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import type { CityPageProps } from '@/site/features/city/model/useCityPage';
import {
  useCatalogPage,
  type CatalogData,
} from '@/site/pages/catalog/model/useCatalogPage';
import { useEffect, useRef } from 'react';

import { useRouter } from 'next/router';

import dynamic from 'next/dynamic';

const DynamicHomePage = dynamic(
  () => import('@/site/pages/catalog/ui/CatalogPage')
);
import Footer from '@/site/widgets/footer/ui/Footer';
import StructuredData from '@/site/shared/ui/StructuredData';
import { restaurantSchema } from '@/site/shared/seo/structuredData';
import { initialCatalog } from '@/site/shared/lib/initialCatalog';

import { roboto } from '@/site/shared/ui/Font';
import { api } from '@/site/shared/api/client';

const this_module = 'home';

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';
import { hasHomeCategorySelection } from '@/site/shared/lib/earlyCategoryClick';

export default function Home(
  props: CityPageProps<CatalogData> & { robots?: string }
) {
  const router = useRouter();
  const hasNovinkiQuery =
    router.isReady &&
    Object.prototype.hasOwnProperty.call(router.query, 'novinki');
  const openedWithNovinkiRef = useRef(false);

  const { city, page, links } = props.data1;
  useCatalogPage(props.data1, 'home');
  useEffect(() => {
    if (hasNovinkiQuery) openedWithNovinkiRef.current = true;
    if (openedWithNovinkiRef.current) return;
    const timer = window.setTimeout(() => {
      if (!hasHomeCategorySelection(city)) window.scrollTo(0, 0);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [hasNovinkiQuery, city]);

  return (
    <div className={roboto.variable}>
      <DynamicHomePage
        page={page}
        city={city}
        robots={props.robots}
        showCategoryH2={true}
        initialCatalog={props.data1.initialCatalog}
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
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );

  const cityFromPath = normalizeCity(query?.city);
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';

  // если город отсутствует/битый (null и т.п.) — уводим на сохранённый или дефолт
  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } }; // 307
  }

  const [data1, footer, locations, headerCatalog] = await Promise.all([
    api(this_module, {
      type: 'get_page_info',
      city_id: city,
      page: '',
    }),
    loadFooter(city),
    loadLocations(city),
    loadCatalog(city),
  ]);

  if (data1?.st === false) {
    throw new Error('Unable to resolve city home page: CMS API unavailable');
  }

  // если бэк не отдал — фоллбек на дефолт, без лупа
  if (!data1 || data1?.page == null) {
    if (city !== 'togliatti') {
      return { redirect: { destination: '/togliatti', permanent: false } };
    }
    return { notFound: true };
  }

  data1.links = footer?.page || {};
  data1.city = city;
  data1.headerCategories = Array.isArray(headerCatalog?.main_cat)
    ? headerCatalog.main_cat
    : data1.cats;
  data1.schema = restaurantSchema(
    city,
    locations?.points || locations?.zones || [],
    footer?.page ?? {}
  );
  data1.initialCatalog = initialCatalog(headerCatalog);

  return { props: { data1 } };
}
