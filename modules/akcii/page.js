import React, { useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSearchParams } from 'next/navigation';
import Meta from '@/components/meta';
import { useCartStore, useCitiesStore, useHeaderStoreNew, useHomeStore } from '@/components/store';
import { useMediaQuery } from '@/ui/PageMaterial';
import { BREAKPOINTS } from '@/utils/breakpoints';
import { updateRouteQuery } from '@/utils/routeQuery';
import { getExtraItemId } from '@/utils/cartExtras';
import { PromotionsView } from '@stories/pages/promotions/ui/PromotionsView';
import { applyPromotionCode, changePromotionQuantity } from './promotionActions';
import { promotionsFromBanners } from './promotionData';
import productImage from './productImage';

const EMPTY_BANNERS = [];

function matchesBanner(current, initial) {
  if (!current) return false;
  if (!initial) return true;
  if (current.city_id != null && initial.city_id != null && String(current.city_id) !== String(initial.city_id)) {
    return false;
  }
  return current.id != null && initial.id != null
    ? String(current.id) === String(initial.id)
    : Boolean(initial.link) && current.link === initial.link;
}

export default function AkciiPage({ page, city, banner, initialBanners = EMPTY_BANNERS, allItems }) {
  const router = useRouter();
  const search = useSearchParams()?.get('akcia');
  const mobile = useMediaQuery(`screen and (max-width: ${BREAKPOINTS.mobileMax}px)`);
  const standalone = Boolean(page?.is_one_actia);
  const isAuth = useHeaderStoreNew(state => state.isAuth);
  const [pageBanner, bannerList, getBanners, catalog] = useHomeStore(state => [
    state.pageBanner,
    state.bannersCity === city ? state.bannerList : null,
    state.getBanners,
    state.itemsCatCity === city ? state.CatsItems : null,
  ]);
  const activeCity = useCitiesStore(state => state.thisCity);
  const [cart, storeItems] = useCartStore(state => [state.items, state.allItems]);
  const cityItems = activeCity === city && storeItems?.length ? storeItems : allItems;
  const current = standalone && (matchesBanner(pageBanner, banner) ? pageBanner : banner);
  const lastClick = useRef(null);

  useEffect(() => {
    if (!standalone && city) getBanners('home', city);
  }, [standalone, city, isAuth, getBanners]);

  const offers = useMemo(() => {
    const banners = standalone
      ? [current].filter(Boolean)
      : (bannerList ?? initialBanners).filter(item =>
          Number(item?.is_active_actii) === 1 && Number(item?.is_active) === 1
        );
    return promotionsFromBanners(banners, cityItems, catalog);
  }, [standalone, current, bannerList, initialBanners, cityItems, catalog]);

  useEffect(() => {
    if (!search || standalone) return;
    const match = offers.find(offer => offer.slug.toLowerCase() === search.toLowerCase());
    const target = match && document.getElementById(match.slug);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth' });
    router.replace(updateRouteQuery(router.asPath, 'akcia', null), undefined, { shallow: true, scroll: false });
  }, [search, standalone, offers, router]);

  useEffect(() => {
    if (!current) return;
    const key = `${city}-${current.id ?? current.link}`;
    if (lastClick.current === key) return;
    lastClick.current = key;
    const promotion = { id: current.id, name: current.title, creative: current.name, position: 1 };
    window.ymDataLayer?.push({ ecommerce: { promoClick: { promotions: [promotion] } } });
  }, [city, current]);

  const counts = {};
  for (const row of cart) {
    if (row.disabled) continue;
    const id = getExtraItemId(row);
    counts[id] = (counts[id] || 0) + Number(row.count);
  }

  function actionsFor(offer) {
    const promoCity = offer.info?.city_id ?? city;
    return {
      city,
      counts,
      renderProductImage: productImage,
      onOpenProduct: item => useHomeStore.getState().getItem('home', city, item.id),
      onSelect: slug => router.push(`/${city}/akcii${slug ? '/' + encodeURIComponent(slug) : ''}`),
      onApply(code) {
        applyPromotionCode(code, promoCity, offer.title, 'akcii');
        if (standalone && offer.info?.promo_action === 1) router.push('/' + city);
      },
      onQuantityChange(id, value) {
        const item = offer.items.find(product => product.id === id);
        if (!item) return;
        changePromotionQuantity({
          item, add: value > (counts[id] || 0), code: offer.info?.name,
          city: promoCity, title: offer.title, source: 'akcii', mobile,
        });
      },
    };
  }

  return (
    <Meta
      title={current?.seo_title || page?.title}
      description={current?.seo_desc || page?.description}
      robots={page?.robots}
    >
      <PromotionsView
        title={page?.page_h}
        offers={offers}
        standalone={standalone}
        mobile={mobile}
        actionsFor={actionsFor}
      />
    </Meta>
  );
}
