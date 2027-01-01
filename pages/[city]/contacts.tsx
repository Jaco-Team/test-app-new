import {
  hasCityPage,
  prepareCityResponse,
} from '@/site/shared/api/cityPageResponse';
import { loadFooter, loadLocations } from '@/site/shared/api/publicCityData';
import type { GetServerSidePropsContext } from 'next';
import {
  useCityPage,
  type CityPageProps,
} from '@/site/features/city/model/useCityPage';
import { loadHeaderCategories } from '@/site/shared/api/serverHeaderCategories';

import ContactsPage from '@/site/pages/contacts/ui/ContactsPage';
import { normalizeLocations } from '@/storefront/entities/contacts/model/normalizeLocations';

import Footer from '@/site/widgets/footer/ui/Footer';
import StructuredData from '@/site/shared/ui/StructuredData';
import {
  breadcrumbSchema,
  contactLocationsSchema,
  schemaGraph,
  webPageSchema,
} from '@/site/shared/seo/structuredData';

import { api } from '@/site/shared/api/client';
import { roboto } from '@/storefront/shared/ui/Font';

const this_module = 'contacts';

import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { getCookie } from '@/site/shared/routing/getCookie';

export default function Contacts(
  props: CityPageProps<{ locations?: ReturnType<typeof normalizeLocations> }>
) {
  const { city, page, links, cities } = props.data1;
  useCityPage(props.data1, 'contacts');

  return (
    <div className={roboto.variable}>
      <ContactsPage
        page={page}
        city={city}
        cities={cities ?? []}
        locations={props.data1.locations ?? undefined}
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

  // если город невалидный/нет — уводим на /{city}
  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const data1 = await api(this_module, {
    type: 'get_page_info',
    catalog_mode: 'compact',
    city_id: city,
    page: 'contacts',
  });

  if (!hasCityPage(data1)) return { notFound: true };

  const [footer, locations, headerCategories] = await Promise.all([
    loadFooter(city),
    loadLocations(city),
    loadHeaderCategories(city, data1.cats),
  ]);

  const points = normalizeLocations(locations);
  const schema = schemaGraph(
    contactLocationsSchema(city, locations?.points || locations?.zones),
    webPageSchema(city, 'contacts', data1.page, 'ContactPage'),
    breadcrumbSchema(city, [
      { name: data1.page?.page_h || 'Контакты', path: '/contacts' },
    ])
  );

  if (points) cacheSuccess(footer, locations);
  return {
    props: {
      data1: {
        ...data1,
        city,
        page: data1.page,
        links: footer?.page ?? {},
        headerCategories,
        locations: points,
        schema,
      },
    },
  };
}
