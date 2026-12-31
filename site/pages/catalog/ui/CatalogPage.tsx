import type { Category } from '@/site/entities/session/model/contracts';
import type { SitePageProps } from '@/site/shared/model/siteTypes';
import { CatalogFrame } from '@stories/pages/home/ui/CatalogFrame';
import Meta from '@/site/shared/ui/Meta';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import HomeBanners from '@/site/widgets/banners/ui/HomeBanners';
import HomePromo from '@/site/widgets/banners/ui/HomePromo';
import MenuCatMobile from './menuCatMobile';
import CardItems from './cardItems';

export default function HomePage({
  page,
  city,
  robots,
  showCategoryH2 = false,
  initialCatalog,
}: SitePageProps & {
  robots?: string;
  showCategoryH2?: boolean;
  initialCatalog?: Category[];
}) {
  const mobile = useHomeMobileLayout();
  return (
    <Meta
      title={page?.title ?? ''}
      description={page?.description ?? ''}
      robots={robots}
    >
      <CatalogFrame
        page={page}
        banner={<HomeBanners city={city} mobile={mobile} />}
        style={{ minHeight: mobile ? '50vh' : '70vh' }}
      >
        {mobile && <MenuCatMobile city={city} />}
        <HomePromo city={city} />
        <CardItems
          city={city}
          showCategoryHeadings={showCategoryH2}
          initialCatsItems={initialCatalog}
        />
      </CatalogFrame>
    </Meta>
  );
}
