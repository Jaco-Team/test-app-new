import { loadHeaderCategories } from '@/utils/serverHeaderCategories';
import React, { useEffect } from 'react';

import Footer from '@/components/footer.js';
import Meta from '@/components/meta.js';
import StructuredData from '@/components/structuredData';
import { AboutContent } from '@stories/pages/about/ui/AboutContent';
import {
  breadcrumbSchema,
  schemaGraph,
  webPageSchema,
} from '@/utils/structuredData';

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

export default React.memo(function About(props) {
  const {
    city,
    cats,
    cities,
    page,
    all_items,
    free_items,
    need_dop,
    links,
    schema,
  } = props.data1;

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

    setActivePage('about');
  }, []);

  return (
    <div className={roboto.variable}>
      <Meta title={page?.title ?? ''} description={page?.description ?? ''} robots={page?.robots}>
        <AboutContent city={city} title={page?.page_h} sectionPrefix="" />
      </Meta>
      <StructuredData data={schema} />

      <Footer cityName={city} active_page={'about'} links={links} />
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

  if (!cityFromPath) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const data1 = await api(this_module, {
    type: 'get_page_info',
    city_id: city,
    page: 'about',
  });

  if (!data1 || data1?.page == null) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  data1.city = city;

  const footer = await api('contacts', {
    type: 'get_page_info',
    city_id: city,
    page: 'info',
  });

  data1.links = footer?.page || {};
  data1.schema = schemaGraph(
    webPageSchema(city, 'about', data1.page, 'AboutPage'),
    breadcrumbSchema(city, [
      { name: data1.page?.page_h || 'О компании', path: '/about' },
    ])
  );

  data1.headerCategories = await loadHeaderCategories(city, data1.cats);

  // Текст и фотографии остаются в AboutContent. Старый HTML из CMS клиенту не нужен.
  const { page_h = '', title = '', description = '', robots = '' } = data1.page;
  data1.page = { page_h, title, description, robots };

  return { props: { data1 } };
}
