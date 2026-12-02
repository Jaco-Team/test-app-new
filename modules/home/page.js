import BannersMobile from './banners/bannersMobile';
import BannersPC from './banners/bannersPC';
import CardItems from './cardItem/cardItems.js';
import ModalCardItemPC from './cardItem/modalCardItemPC.js';
import ModalItemPC from './cardItem/modal_item_PC';
import ModalCardItemMobile from './cardItem/modalCardItemMobile';
import ModalItemMobile from './cardItem/modal_item_Mobile';
import ModalBannerPC from './banners/modalBannersPC';
import ModalBannerMobile from './banners/modalBannersMobile';
import MenuCatMobile from './menuCatMobile/menuCatMobile';
import DeliveryTitle from './deliveryTitle/DeliveryTitle';
import Filter from './filter/filter';
import PreFooterText from './preFooterText/PreFooterText';

import Meta from '@/components/meta.js';

import { useHomeMobileLayout } from '@/utils/useHomeMobileLayout';

export default function HomePage({
  page,
  city,
  robots,
  showCategoryH2 = false,
  initialCatalog = null,
}) {
  const isHomeMobile = useHomeMobileLayout();
  //console.log('JACO DEPLOY TEST: 2026-09-17 v8');
  return (
    <Meta title={page?.title ?? ''} description={page?.description ?? ''} robots={robots}>
      <div style={{ minHeight: isHomeMobile ? '50vh' : '70vh' }}>
        {isHomeMobile ? (
          <>
            <BannersMobile />
            <DeliveryTitle text={page?.page_h} />
            <MenuCatMobile city={city} />
            <ModalBannerMobile />
          </>
        ) : (
          <>
            <BannersPC />
            <DeliveryTitle text={page?.page_h} />
            <ModalBannerPC />
          </>
        )}

        {isHomeMobile ? (
          <>
            <ModalItemMobile />
            <ModalCardItemMobile />
          </>
        ) : (
          <>
            <ModalItemPC />
            <ModalCardItemPC />
          </>
        )}

        <Filter />

        <CardItems
          showCategoryHeadings={showCategoryH2}
          initialCatsItems={initialCatalog}
        />
        <PreFooterText htmlContent={page?.content} />
      </div>
    </Meta>
  );
}
