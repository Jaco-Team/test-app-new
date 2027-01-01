import {
  hasCityPage,
  prepareCityResponse,
} from '@/site/shared/api/cityPageResponse';
import { loadCatalog, loadFooter } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import type { CityPageProps } from '@/site/features/city/model/useCityPage';
import {
  useCatalogPage,
  type CatalogData,
} from '@/site/pages/catalog/model/useCatalogPage';
import { useEffect } from 'react';

import dynamic from 'next/dynamic';

import Footer from '@/site/widgets/footer/ui/Footer';
import StructuredData from '@/site/shared/ui/StructuredData';
import {
  breadcrumbSchema,
  menuSchema,
  schemaGraph,
} from '@/site/shared/seo/structuredData';
import { initialCatalog } from '@/site/shared/lib/initialCatalog';
const DynamicHomePage = dynamic(
  () => import('@/site/pages/catalog/ui/CatalogPage')
);

import { roboto } from '@/storefront/shared/ui/Font';
import { api } from '@/site/shared/api/client';

const this_module = 'home';

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';

export default function Home(
  props: CityPageProps<CatalogData> & { robots?: string }
) {
  const { city, page, links } = props.data1;
  useCatalogPage(props.data1, 'home');
  useEffect(() => {
    const timer = window.setTimeout(() => window.scrollTo(0, 0), 100);
    return () => window.clearTimeout(timer);
  }, [props.data1]);

  return (
    <div className={roboto.variable}>
      <DynamicHomePage
        page={page}
        city={city}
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
  const cacheSuccess = prepareCityResponse(res);

  const cityFromPath = normalizeCity(query?.city);
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';

  // если в URL нет валидного города — уводим на сохранённый/дефолтный
  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } }; // 307
  }

  const data = {
    type: 'get_page_info' as const,
    catalog_mode: 'menu' as const,
    city_id: city,
    page: 'menu',
  };

  const [data1, headerCatalog, footer] = await Promise.all([
    api(this_module, data),
    loadCatalog(city),
    loadFooter(city),
  ]);

  if (!hasCityPage(data1)) return { notFound: true };

  data1.links = footer?.page || {};
  data1.city = city;
  data1.headerCategories = Array.isArray(headerCatalog?.main_cat)
    ? headerCatalog.main_cat
    : data1.cats;
  data1.schema = schemaGraph(
    menuSchema(city, data1.cats, headerCatalog),
    breadcrumbSchema(city, [{ name: 'Меню', path: '/menu' }])
  );
  data1.initialCatalog = initialCatalog(headerCatalog);

  cacheSuccess(footer, headerCatalog);
  return { props: { data1 } };
}
