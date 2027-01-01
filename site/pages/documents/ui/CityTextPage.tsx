import type { getCityTextPagePresentation } from '@/site/shared/routing/cityPageRoute';

import Footer from '@/site/widgets/footer/ui/Footer';
import Meta from '@/site/shared/ui/Meta';
import StructuredData from '@/site/shared/ui/StructuredData';
import {
  useCityPage,
  type CityPageProps,
} from '@/site/features/city/model/useCityPage';
import { roboto } from '@/storefront/shared/ui/Font';
import PageText from '@/site/widgets/docs/ui/PageText';

interface CityTextPageProps extends CityPageProps {
  slug: string;
  presentation: ReturnType<typeof getCityTextPagePresentation>;
}

export default function CityTextPage({
  data1,
  slug,
  presentation,
}: CityTextPageProps) {
  const { city, page, links, schema } = data1;

  useCityPage(data1, presentation.activePage || slug);

  const rootClassName = presentation.rootClass
    ? `${roboto.variable} ${presentation.rootClass}`
    : roboto.variable;

  const pageContent = (
    <>
      <Meta
        title={page?.title ?? ''}
        description={page?.description ?? ''}
        canonicalPath={
          presentation.canonicalCity
            ? `/${presentation.canonicalCity}/${slug}`
            : undefined
        }
      >
        <PageText
          page={page}
          slug={slug}
          presentation={presentation}
          cityName={city}
          links={links}
        />
      </Meta>
      <StructuredData data={schema} />
    </>
  );

  return (
    <div className={rootClassName}>
      {presentation.contentWrapperClass ? (
        <div className={presentation.contentWrapperClass}>{pageContent}</div>
      ) : (
        pageContent
      )}
      {presentation.footerWrapperClass ? (
        <div className={presentation.footerWrapperClass}>
          <Footer
            cityName={city}
            active_page={presentation.footerActivePage}
            links={links}
          />
        </div>
      ) : (
        <Footer
          cityName={city}
          active_page={presentation.footerActivePage}
          links={links}
        />
      )}
    </div>
  );
}
