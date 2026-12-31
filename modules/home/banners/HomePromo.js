import { useMemo } from 'react';
import { useCartStore, useHomeStore } from '@/components/store';
import { applyPromotionCode, changePromotionQuantity } from '@/modules/akcii/promotionActions';
import { getPromotionItems, getPromotionMedia } from '@/modules/akcii/promotionData';
import productImage from '@/modules/akcii/productImage';
import { getExtraCount } from '@/utils/cartExtras';
import { useHomeMobileLayout } from '@/utils/useHomeMobileLayout';
import { PromoPanel } from '@stories/widgets/home/ui/banner-modal/PromoPanel';

export default function HomePromo({ city }) {
  const banner = useHomeStore(state => state.openModalBanner ? state.banner : null);
  if (!banner) return null;
  return <PromoDetails key={banner.id} banner={banner} city={city} />;
}

function PromoDetails({ banner, city }) {
  const mobile = useHomeMobileLayout();
  const catalog = useHomeStore((state) => state.CatsItems);
  const productOpen = useHomeStore((state) => state.isOpenModal);
  const allItems = useCartStore((state) => state.allItems);
  const cart = useCartStore((state) => state.items);
  const promo = useMemo(() => {
    const typePromo = Number(banner.info?.promo_action) || 0;
    return {
      ...banner,
      ...getPromotionMedia(banner),
      title: banner.title || banner.name,
      typePromo,
      promoCode: typePromo ? banner.info.name : undefined,
      items: getPromotionItems(banner, allItems, catalog).filter(item => item.id != null && item.name),
    };
  }, [banner, catalog, allItems]);

  function quantity(item) {
    return getExtraCount(cart, Number(item.id));
  }

  function changeQuantity(item, value) {
    changePromotionQuantity({
      item,
      add: value > quantity(item),
      code: promo.promoCode,
      city: banner.info?.city_id ?? city,
      title: banner.title,
      source: 'home',
      mobile,
    });
  }

  return (
    <PromoPanel
      banner={promo}
      onClose={() => useHomeStore.getState().setActiveBanner(false, null)}
      paused={productOpen}
      quantity={quantity}
      changeQuantity={changeQuantity}
      renderProductImage={productImage}
      onOpenProduct={item => useHomeStore.getState().getItem('home', city, item.id)}
      onApplyPromo={code => applyPromotionCode(code, banner.info?.city_id ?? city, banner.title, 'home')}
    />
  );
}
