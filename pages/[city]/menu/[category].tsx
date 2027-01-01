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
  categoryName,
  categorySchema,
  schemaGraph,
} from '@/site/shared/seo/structuredData';
import { initialCatalog } from '@/site/shared/lib/initialCatalog';
const DynamicHomePage = dynamic(
  () => import('@/site/pages/catalog/ui/CatalogPage')
);

import { roboto } from '@/storefront/shared/ui/Font';
import { api } from '@/site/shared/api/client';

const this_module = 'category';

import { catalogRoute } from '@/site/shared/routing/catalogRoute';
import { shouldShowCategoryHeadings } from '@/storefront/shared/seo/seoHeadings';

export default function Home(
  props: CityPageProps<CatalogData> & { robots?: string }
) {
  const { city, page, links } = props.data1;
  useCatalogPage(props.data1, 'category');
  const showCategoryH2 = shouldShowCategoryHeadings(props.data1.category ?? '');
  useEffect(() => {
    const timer = window.setTimeout(() => window.scrollTo(0, 0), 100);
    return () => window.clearTimeout(timer);
  }, [props.data1]);

  return (
    <div className={roboto.variable}>
      <DynamicHomePage
        page={page}
        city={city}
        showCategoryH2={showCategoryH2}
        initialCatalog={props.data1.initialCatalog}
      />
      <StructuredData data={props.data1.schema} />

      <Footer cityName={city} active_page={this_module} links={links} />
    </div>
  );
}

export async function getServerSideProps({
  res,
  params,
  query,
}: GetServerSidePropsContext) {
  const route = catalogRoute(
    (params || query)?.city,
    (params || query)?.category
  );
  if (!route) return { notFound: true };
  const { city, category } = route;
  const cacheSuccess = prepareCityResponse(res);

  const [data1, catalog] = await Promise.all([
    api('home', {
      type: 'get_page_info',
      city_id: city,
      page: category,
      catalog_mode: 'menu',
    }),
    loadCatalog(city),
  ]);

  if (!hasCityPage(data1)) return { notFound: true };

  // если бэк говорит, что категории нет — уводим на главную города,
  // но НЕ для '' и не для 'menu'
  if (
    parseInt(String(data1?.page?.category_id), 10) === 0 &&
    category !== '' &&
    category !== 'menu' &&
    category !== 'rolly'
  ) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const footer = await loadFooter(city);

  data1.links = footer?.page || {};
  data1.city = city;
  data1.category = category;
  data1.headerCategories = Array.isArray(catalog?.main_cat)
    ? catalog.main_cat
    : data1.cats;
  data1.schema = schemaGraph(
    categorySchema(city, category, catalog),
    breadcrumbSchema(city, [
      { name: 'Меню', path: '/menu' },
      {
        name: categoryName(catalog, category),
        path: `/menu/${encodeURIComponent(category)}`,
      },
    ])
  );
  data1.initialCatalog = initialCatalog(catalog, category);

  cacheSuccess(footer, catalog);
  return { props: { data1 } };
}
