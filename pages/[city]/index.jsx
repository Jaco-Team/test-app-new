import React, { useEffect, useRef } from 'react';

import { useRouter } from 'next/router';

import dynamic from 'next/dynamic';

const DynamicHomePage = dynamic(() => import('@/modules/home/page.js'));
import Footer from '@/components/footer.js';
import StructuredData from '@/components/structuredData';
import { restaurantSchema } from '@/utils/structuredData';
import { initialCatalog } from '@/utils/initialCatalog';

import { roboto } from '@/ui/Font.js';
import { api } from '@/components/api.js';

import {
  useHomeStore,
  useCitiesStore,
  useHeaderStoreNew,
  useCartStore,
} from '@/components/store.js';

const this_module = 'home';

import { normalizeCity } from '@/utils/normalizeCity';
import { getCookie } from '@/utils/getCookie';
import { hasHomeCategorySelection } from '@/utils/earlyCategoryClick';

export default function Home(props) {
  const router = useRouter();
  const hasNovinkiQuery =
    router.isReady &&
    Object.prototype.hasOwnProperty.call(router.query, 'novinki');
  const openedWithNovinkiRef = useRef(false);

  if (hasNovinkiQuery) {
    openedWithNovinkiRef.current = true;
  }

  const {
    city,
    cats,
    cities,
    page,
    all_items,
    free_items,
    need_dop,
    tags,
    links,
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

  const [getBanners, setAllTags, seedItemsCatFromPage, getItemsCat] =
    useHomeStore((state) => [
      state.getBanners,
      state.setAllTags,
      state.seedItemsCatFromPage,
      state.getItemsCat,
    ]);
  const [thisCity, setThisCity, setThisCityRu, setThisCityList] =
    useCitiesStore((state) => [
      state.thisCity,
      state.setThisCity,
      state.setThisCityRu,
      state.setThisCityList,
    ]);
  const [setActivePage] = useHeaderStoreNew((state) => [state?.setActivePage]);

  useEffect(() => {
    if (thisCity === city && allItems.length > 0) {
      return;
    }

    const found = Array.isArray(cities)
      ? cities.find((item) => item?.link == city)
      : null;

    setThisCity(city);
    setThisCityRu(found?.name ?? '');
    setThisCityList(cities);
    setAllItems(all_items);

    const timer = setTimeout(() => {
      changeAllItems();
    }, 300);

    return () => clearTimeout(timer);
  }, [
    allItems.length,
    all_items,
    changeAllItems,
    cities,
    city,
    setAllItems,
    setThisCity,
    setThisCityList,
    setThisCityRu,
    thisCity,
  ]);

  useEffect(() => {
    if (!hasNovinkiQuery && !openedWithNovinkiRef.current) {
      setTimeout(() => {
        if (!hasHomeCategorySelection(city)) window.scrollTo(0, 0);
      }, 100);
    }

    getBanners(this_module, city);

    if (allItems.length == 0) {
      setAllItems(all_items);
    }

    seedItemsCatFromPage(cats, all_items, city);
    getItemsCat(this_module, city);

    setAllTags(tags);

    setFreeItems(free_items);
    setNeedDops(need_dop);

    getCartLocalStorage();

    setActivePage('home');
  }, [
    allItems.length,
    all_items,
    cats,
    city,
    free_items,
    getBanners,
    getCartLocalStorage,
    getItemsCat,
    hasNovinkiQuery,
    need_dop,
    seedItemsCatFromPage,
    setActivePage,
    setAllItems,
    setAllTags,
    setFreeItems,
    setNeedDops,
    tags,
  ]);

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

export async function getServerSideProps({ req, res, query }) {
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,DELETE,PATCH,POST,PUT');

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
    api('contacts', {
      type: 'get_page_info',
      city_id: city,
      page: 'info',
    }),
    api('contacts', { type: 'get_addr_zone_web', city_id: city }),
    api('home', { type: 'get_items_cat', city_id: city }),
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
    locations?.points || locations?.zones,
    footer?.page
  );
  data1.initialCatalog = initialCatalog(headerCatalog);

  return { props: { data1 } };
}
