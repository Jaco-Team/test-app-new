import type { Promotion } from '@/storefront/widgets/promotions/model/types';
import type { PromotionActions } from '@/storefront/widgets/promotions/ui/promotion-detail/BannerFullPC';
import type { Banner, Product } from '@/site/entities/session/types';
import type { SitePageProps } from '@/site/shared/model/siteTypes';
import { useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSearchParams } from 'next/navigation';
import Meta from '@/site/shared/ui/Meta';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useHomeStore,
} from '@/site/entities/session';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import { updateRouteQuery } from '@/site/shared/routing/routeQuery';
import { getExtraItemId } from '@/site/shared/lib/cartExtras';
import { PromotionsView } from '@/storefront/pages/promotions/ui/PromotionsView';
import {
  applyPromotionCode,
  changePromotionQuantity,
} from '@/site/features/promotion/model/promotionActions';
import { promotionsFromBanners } from '@/site/features/promotion/model/promotionData';
import productImage from '@/site/features/promotion/ui/productImage';

interface AkciiProps extends SitePageProps {
  banner?: Banner;
  initialBanners?: Banner[];
  allItems?: Product[];
}

const EMPTY_BANNERS: Banner[] = [];

function matchesBanner(current: Banner | null, initial?: Banner) {
  if (!current) return false;
  if (!initial) return true;
  if (
    current.city_id != null &&
    initial.city_id != null &&
    String(current.city_id) !== String(initial.city_id)
  ) {
    return false;
  }
  return current.id != null && initial.id != null
    ? String(current.id) === String(initial.id)
    : Boolean(initial.link) && current.link === initial.link;
}

export default function AkciiPage({
  page,
  city,
  banner,
  initialBanners = EMPTY_BANNERS,
  allItems,
}: AkciiProps) {
  const router = useRouter();
  const search = useSearchParams()?.get('akcia');
  const mobile = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );
  const standalone = Boolean(page?.is_one_actia);
  const isAuth = useHeaderStoreNew((state) => state.isAuth);
  const [pageBanner, bannerList, getBanners, catalog] = useHomeStore(
    (state) => [
      state.pageBanner,
      state.bannersCity === city ? state.bannerList : null,
      state.getBanners,
      state.itemsCatCity === city ? state.CatsItems : null,
    ]
  );
  const activeCity = useCitiesStore((state) => state.thisCity);
  const [cart, storeItems] = useCartStore((state) => [
    state.items,
    state.allItems,
  ]);
  const cityItems =
    activeCity === city && storeItems?.length ? storeItems : allItems;
  const current = standalone
    ? matchesBanner(pageBanner, banner)
      ? pageBanner
      : banner
    : null;
  const lastClick = useRef<string>(null);

  useEffect(() => {
    if (!standalone && city) getBanners('home', city);
  }, [standalone, city, isAuth, getBanners]);

  const offers = useMemo(() => {
    const banners = standalone
      ? current
        ? [current]
        : []
      : (bannerList ?? initialBanners).filter(
          (item) =>
            Number(item?.is_active_actii) === 1 && Number(item?.is_active) === 1
        );
    return promotionsFromBanners(banners, cityItems ?? [], catalog ?? []);
  }, [standalone, current, bannerList, initialBanners, cityItems, catalog]);

  useEffect(() => {
    if (!search || standalone) return;
    const match = offers.find(
      (offer) => offer.slug.toLowerCase() === search.toLowerCase()
    );
    const target = match && document.getElementById(match.slug);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth' });
    router.replace(updateRouteQuery(router.asPath, 'akcia', null), undefined, {
      shallow: true,
      scroll: false,
    });
  }, [search, standalone, offers, router]);

  useEffect(() => {
    if (!current) return;
    const key = `${city}-${current.id ?? current.link}`;
    if (lastClick.current === key) return;
    lastClick.current = key;
    const promotion = {
      id: current.id,
      name: current.title,
      creative: current.name,
      position: 1,
    };
    window.ymDataLayer?.push({
      ecommerce: { promoClick: { promotions: [promotion] } },
    });
  }, [city, current]);

  const counts: Record<string, number> = {};
  for (const row of cart) {
    if (row.disabled) continue;
    const id = getExtraItemId(row);
    counts[id] = (counts[id] || 0) + Number(row.count);
  }

  function actionsFor(offer: Promotion): PromotionActions {
    const promoCity = offer.info?.city_id ?? city;
    return {
      city,
      counts,
      renderProductImage: productImage,
      onOpenProduct: (item) =>
        useHomeStore.getState().getItem('home', city, item.id),
      onSelect: (slug) =>
        router.push(
          `/${city}/akcii${slug ? '/' + encodeURIComponent(slug) : ''}`
        ),
      onApply(code) {
        applyPromotionCode(code, promoCity, offer.title, 'akcii');
        if (standalone && offer.info?.promo_action === 1)
          router.push('/' + city);
      },
      onQuantityChange(id, value) {
        const item = offer.items.find((product) => product.id === id);
        if (!item) return;
        changePromotionQuantity({
          item,
          add: value > (counts[id] || 0),
          code: offer.info?.name,
          city: promoCity,
          title: offer.title,
          source: 'akcii',
          mobile,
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
