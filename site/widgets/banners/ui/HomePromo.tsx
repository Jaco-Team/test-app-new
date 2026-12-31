import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import type { Banner as PromoBanner } from '@stories/widgets/home/ui/banner-list/model/types';
import { dish } from '@/site/entities/session/model/productData';
import type { Banner } from '@/site/entities/session/model/contracts';
import { useMemo } from 'react';
import { useCartStore, useHomeStore } from '@/site/entities/session';
import {
  applyPromotionCode,
  changePromotionQuantity,
} from '@/site/features/promotion/model/promotionActions';
import {
  getPromotionItems,
  getPromotionMedia,
} from '@/site/features/promotion/model/promotionData';
import productImage from '@/site/features/promotion/ui/productImage';
import { getExtraCount } from '@/site/shared/lib/cartExtras';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import { PromoPanel } from '@stories/widgets/home/ui/banner-modal/PromoPanel';

export default function HomePromo({ city }: { city: string }) {
  const banner = useHomeStore((state) =>
    state.openModalBanner ? state.banner : null
  );
  if (!banner) return null;
  return <PromoDetails key={banner.id} banner={banner} city={city} />;
}

function PromoDetails({ banner, city }: { banner: Banner; city: string }) {
  const mobile = useHomeMobileLayout();
  const catalog = useHomeStore((state) => state.CatsItems);
  const productOpen = useHomeStore((state) => state.isOpenModal);
  const allItems = useCartStore((state) => state.allItems);
  const cart = useCartStore((state) => state.items);
  const promo = useMemo<PromoBanner>(() => {
    const typePromo = Number(banner.info?.promo_action);
    return {
      ...banner,
      id: String(banner.id),
      image: '',
      ...getPromotionMedia(banner),
      title: banner.title || banner.name || '',
      typePromo:
        typePromo === 1 || typePromo === 2 || typePromo === 3 ? typePromo : 0,
      promoCode: typePromo ? banner.info?.name : undefined,
      items: getPromotionItems(banner, allItems, catalog)
        .filter((item) => item.id != null && item.name)
        .map(dish),
    };
  }, [banner, catalog, allItems]);

  function quantity(item: ProductItem) {
    return getExtraCount(cart, Number(item.id));
  }

  function changeQuantity(item: ProductItem, value: number) {
    changePromotionQuantity({
      item,
      add: value > quantity(item),
      code: promo.promoCode,
      city: banner.info?.city_id ?? city,
      title: promo.title,
      source: 'home',
      mobile,
    });
  }

  return (
    <PromoPanel
      banner={promo}
      onClose={() => useHomeStore.getState().setActiveBanner(false)}
      paused={productOpen}
      quantity={quantity}
      changeQuantity={changeQuantity}
      renderProductImage={productImage}
      onOpenProduct={(item) =>
        useHomeStore.getState().getItem('home', city, item.id)
      }
      onApplyPromo={(code) =>
        applyPromotionCode(
          code,
          banner.info?.city_id ?? city,
          promo.title,
          'home'
        )
      }
    />
  );
}
