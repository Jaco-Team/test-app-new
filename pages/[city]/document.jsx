import { loadHeaderCategories } from '@/utils/serverHeaderCategories';
import React, { useEffect } from 'react';

import Footer from '@/components/footer.js';
import PageText from '@/modules/pageText';

import { roboto } from '@/ui/Font.js';
import {
  useCitiesStore,
  useHeaderStoreNew,
  useCartStore,
} from '@/components/store.js';
import { api } from '@/components/api.js';

const this_module = 'contacts';

import { normalizeCity } from '@/utils/normalizeCity';
import { getCookie } from '@/utils/getCookie';

export default React.memo(function Document(props) {
  const { city, cities, all_items, free_items, need_dop, links } =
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

  const setActivePage = useHeaderStoreNew((state) => state.setActivePage);

  useEffect(() => {
    if (thisCity != city) {
      setThisCity(city);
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

    setActivePage('document');
  }, []);

  return (
    <div className={roboto.variable}>
      <PageText cityName={city} slug="document" links={links} />

      <Footer cityName={city} active_page={'document'} links={links} />
    </div>
  );
});

export async function getServerSideProps({ req, res, query }) {
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );

  const cityFromPath = normalizeCity(query?.city);
  const savedCity = normalizeCity(getCookie(req, 'city'));
  const city = cityFromPath || savedCity || 'togliatti';

  // если город невалидный/пустой (null и т.п.) — уводим на нормальный /{city}/document
  if (!cityFromPath) {
    return { redirect: { destination: `/${city}/document`, permanent: false } };
  }

  const data1 = await api(this_module, {
    type: 'get_page_info',
    city_id: city,
    page: 'about',
  });

  if (!data1 || !data1?.page) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const footer = await api('contacts', {
    type: 'get_page_info',
    city_id: city,
    page: 'info',
  });

  data1.links = footer?.page || {};
  data1.city = city;

  data1.headerCategories = await loadHeaderCategories(city, data1.cats);

  return { props: { data1 } };
}
