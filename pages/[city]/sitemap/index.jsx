import { loadHeaderCategories } from '@/utils/serverHeaderCategories';
import React, { useEffect } from 'react';
import Link from 'next/link';
import Meta from '@/components/meta';
import { normalizeSitemap } from '@stories/pages/sitemap/model/normalizeSitemap';
import { SitemapView } from '@stories/pages/sitemap/ui/SitemapView';

import { roboto } from '@/ui/Font.js';
import { api } from '@/components/api.js';
import {
  useCitiesStore,
  useHeaderStoreNew,
  useCartStore,
} from '@/components/store.js';

import Footer from '@/components/footer.js';

import { normalizeCity } from '@/utils/normalizeCity';
import { getCookie } from '@/utils/getCookie';

export default React.memo(function SiteMap(props) {
  const {
    city,
    cities = [],
    all_items = [],
    free_items = [],
    need_dop = [],
    links = {},
    sitemap,
    page,
  } = props.data1 || {};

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
      const found = Array.isArray(cities)
        ? cities.find((item) => item?.link == city)
        : null;
      setThisCityRu(found?.name ?? '');
      setThisCityList(cities);

      setAllItems(all_items);
      setTimeout(() => changeAllItems(), 300);
    }

    if (allItems.length == 0) setAllItems(all_items);

    setFreeItems(free_items);
    setNeedDops(need_dop);
    getCartLocalStorage();

    setActivePage('sitemap');
  }, [city]);

  return (
    <div className={roboto.variable}>
      <Meta title={page?.title} description={page?.description} robots={page?.robots}>
        <SitemapView city={city} title={page?.page_h} Link={Link} {...sitemap} />
      </Meta>

      <Footer cityName={city} links={links} active_page={'sitemap'} />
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

  const data1 = await api('home', {
    type: 'get_page_info',
    city_id: city,
    page: 'sitemap',
  });

  if (!data1) {
    return { redirect: { destination: `/${city}`, permanent: false } };
  }

  const [sitemap, promotions, footer, headerCategories] = await Promise.all([
    api('home', { type: 'get_sitemap', city_id: city }),
    api('home', { type: 'get_banners', city_id: city, token: null }),
    api('contacts', { type: 'get_page_info', city_id: city, page: 'info' }),
    loadHeaderCategories(city, data1.cats),
  ]);

  // В клиентский HTML передаём только названия и ссылки, без содержимого баннеров.
  data1.sitemap = normalizeSitemap({
    pages: sitemap?.pages,
    category: sitemap?.category,
    promotions: promotions?.banners,
  });
  data1.links = footer?.page || {};
  data1.city = city;
  data1.headerCategories = headerCategories;

  return { props: { data1 } };
}
