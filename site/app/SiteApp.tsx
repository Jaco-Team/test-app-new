import '@/site/shared/media/cdnImageRoute';
import type { AppProps } from 'next/app';
import type { HeaderCategory } from '@/storefront/widgets/header/ui/HeaderView';
import type { SiteCity, SitePage } from '@/site/shared/model/siteTypes';
import {
  isIsolatedSite,
  isTrackingRestrictedPage,
} from '@/site/shared/routing/tracking';
import * as Sentry from '@sentry/nextjs';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { ClientMetricaProvider } from './layout/ClientMetricaProvider';

import Header from '@/site/app/layout/Header';
import ProductModal from '@/site/widgets/product/ui/ProductModal';
import { AppErrorFallback } from '@/storefront/pages/service/ui/AppErrorFallback';
import RecommendationToast from '@/site/features/recommendations/ui/recommendationToast';
import { getClientNetworkContext } from '@/site/shared/monitoring/clientMonitoring';
import { cleanMonitoringUrl } from '@/site/shared/monitoring/sentryPrivacy';
import { useSiteMonitoring } from './model/useSiteMonitoring';
import { TrackingScripts } from './layout/TrackingScripts';

interface SiteProps {
  statusCode?: number;
  data1?: {
    city?: string;
    cities?: SiteCity[];
    cats?: HeaderCategory[];
    headerCategories?: HeaderCategory[];
    page?: SitePage;
  };
}

const theme = createTheme({
  palette: { primary: { main: '#CC0033' } },
  components: {
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

export default function MyApp({
  Component,
  pageProps,
  router,
}: AppProps<SiteProps>) {
  const city = pageProps?.data1?.city;
  const trackingRestricted =
    isTrackingRestrictedPage(router.pathname) ||
    isTrackingRestrictedPage(router.asPath);
  const showHeader =
    pageProps?.statusCode !== 404 &&
    pageProps?.statusCode !== 500 &&
    typeof city !== 'undefined' &&
    Boolean(pageProps?.data1?.page);

  useSiteMonitoring(trackingRestricted || isIsolatedSite());

  const appContent = trackingRestricted ? (
    <Component {...pageProps} />
  ) : (
    <>
      {!isIsolatedSite() && <TrackingScripts city={city} />}
      {/* Header */}
      {showHeader && (
        <Header
          city={city}
          cats={pageProps?.data1?.headerCategories || pageProps?.data1?.cats}
          city_list={pageProps?.data1?.cities ?? []}
        />
      )}

      <ClientMetricaProvider>
        <Component
          key={pageProps?.data1?.city || 'standalone'}
          {...pageProps}
        />
        <ProductModal />
      </ClientMetricaProvider>
      <RecommendationToast />
    </>
  );

  return (
    <ThemeProvider theme={theme}>
      <Sentry.ErrorBoundary
        fallback={({ resetError }) => (
          <AppErrorFallback
            city={city}
            resetError={() => {
              resetError();
              window.location.reload();
            }}
          />
        )}
        beforeCapture={(scope) => {
          scope.setTag('surface', 'app-root');
          scope.setContext('connectivity', getClientNetworkContext());
          scope.setExtra('city', city || null);
          scope.setExtra(
            'pageUrl',
            typeof window !== 'undefined'
              ? cleanMonitoringUrl(window.location.href)
              : null
          );
        }}
      >
        {appContent}
      </Sentry.ErrorBoundary>
    </ThemeProvider>
  );
}
