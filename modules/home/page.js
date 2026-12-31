import BannersMobile from './banners/bannersMobile';
import BannersPC from './banners/bannersPC';
import CardItems from './cardItem/cardItems.js';
import HomePromo from './banners/HomePromo';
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
          </>
        ) : (
          <>
            <BannersPC />
            <DeliveryTitle text={page?.page_h} />
          </>
        )}

        <HomePromo city={city} />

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
