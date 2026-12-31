import { loadHeaderCategories } from '@/utils/serverHeaderCategories';
import React, { useEffect } from 'react';

import ContactsPage from '@/modules/contacts/page';
import { normalizeLocations } from '@stories/entities/contacts/model/normalizeLocations';

import Footer from '@/components/footer.js';
import StructuredData from '@/components/structuredData';
import {
  breadcrumbSchema,
  contactLocationsSchema,
  schemaGraph,
  webPageSchema,
} from '@/utils/structuredData';

import { api } from '@/components/api';
import {
  useCitiesStore,
  useHeaderStoreNew,
  useCartStore,
} from '@/components/store.js';
import { roboto } from '@/ui/Font.js';

const this_module = 'contacts';

import { normalizeCity } from '@/utils/normalizeCity';
import { getCookie } from '@/utils/getCookie';

export default function Contacts(props) {
  const { city, cats, cities, page, all_items, free_items, need_dop, links } =
    props.data1;

  const [
    setAllItems,
    setFreeItems,
    allItems,
    changeAllItems,
    setNeedDops,
    getCartLocalStorage,
  ] = useCartStore((state) => [
    state.setAllItems,
    state.setFreeItems,
    state.allItems,
    state.changeAllItems,
    state.setNeedDops,
    state.getCartLocalStorage,
  ]);

  const [thisCity, setThisCity, setThisCityRu, setThisCityList] =
    useCitiesStore((state) => [
      state.thisCity,
      state.setThisCity,
      state.setThisCityRu,
      state.setThisCityList,
    ]);

  const [setActivePage] = useHeaderStoreNew((state) => [state.setActivePage]);

  useEffect(() => {
    if (thisCity != city) {
      setThisCity(city);
      //setThisCityRu( cities.find( item => item.link == city )['name'] );

      const found = Array.isArray(cities)
        ? cities.find((item) => item?.link == city)
        : null;
      setThisCityRu(found?.name ?? '');

      setThisCityList(cities);
      setAllItems(all_items);

      setTimeout(() => {
        changeAllItems();
      }, 300);
    }

    if (allItems.length == 0) {
      setAllItems(all_items);
    }

    setFreeItems(free_items);
    setNeedDops(need_dop);

    getCartLocalStorage();

    setActivePage(this_module);
  }, [city, thisCity]);

  return (
    <div className={roboto.variable}>
      <ContactsPage page={page} city={city} cities={cities} locations={props.data1.locations} />
      <StructuredData data={props.data1.schema} />

      <Footer cityName={city} active_page={this_module} links={links} />
    </div>
  );
}

export async function getServerSideProps({ req, res, query }) {
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );

  const cityFromPath = normalizeCity(query?.city);
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';

  // если город невалидный/нет — уводим на /{city}
  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const data1 = await api(this_module, {
    type: 'get_page_info',
    city_id: city,
    page: 'contacts',
  });

  // если бэк не дал страницу — тоже на /{city}
  if (!data1?.page) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const [footer, locations] = await Promise.all([
    api('contacts', { type: 'get_page_info', city_id: city, page: 'info' }),
    api('contacts', { type: 'get_addr_zone_web', city_id: city }),
  ]);

  data1.locations = normalizeLocations(locations);
  if (!data1.locations) res.setHeader('Cache-Control', 'no-store');
  data1.links = footer?.page || {};
  data1.city = city;
  data1.schema = schemaGraph(
    contactLocationsSchema(city, locations?.points || locations?.zones),
    webPageSchema(city, 'contacts', data1.page, 'ContactPage'),
    breadcrumbSchema(city, [
      { name: data1.page?.page_h || 'Контакты', path: '/contacts' },
    ])
  );

  data1.headerCategories = await loadHeaderCategories(city, data1.cats);

  return { props: { data1 } };
}
