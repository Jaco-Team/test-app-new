import type { AppProps } from 'next/app';
import type { HeaderCategory } from '@stories/widgets/header/ui/HeaderView';
import type { SiteCity, SitePage } from '@/site/shared/model/siteTypes';
import { useHydrated } from '@/site/shared/lib/useHydrated';
import { isOnlyPayPagePath } from '@/site/shared/routing/paymentPage';
import * as Sentry from '@sentry/nextjs';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import {
  MetricaExperimentsContext,
  MetricaExperimentsProvider,
} from 'yandex-metrica-ab-react';

import Header from '@/site/app/layout/Header';
import ProductModal from '@/site/widgets/product/ui/ProductModal';
import { AppErrorFallback } from '@stories/pages/service/ui/AppErrorFallback';
import RecommendationToast from '@/site/features/recommendations/ui/recommendationToast';
import { getClientNetworkContext } from '@/site/shared/monitoring/clientMonitoring';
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

function ClientMetricaProvider({ children }: React.PropsWithChildren) {
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <MetricaExperimentsContext.Provider value={{ flags: {}, ready: false }}>
        {children}
      </MetricaExperimentsContext.Provider>
    );
  }

  return (
    <MetricaExperimentsProvider clientId="metrika.47085879">
      {children}
    </MetricaExperimentsProvider>
  );
}

export default function MyApp({
  Component,
  pageProps,
  router,
}: AppProps<SiteProps>) {
  const city = pageProps?.data1?.city;
  const isOnlyPayPage = isOnlyPayPagePath(router.pathname);
  const showHeader =
    pageProps?.statusCode !== 404 &&
    pageProps?.statusCode !== 500 &&
    typeof city !== 'undefined' &&
    Boolean(pageProps?.data1?.page);

  useSiteMonitoring(isOnlyPayPage);

  const appContent = isOnlyPayPage ? (
    <Component {...pageProps} />
  ) : (
    <>
      <TrackingScripts city={city} />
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
              ? isOnlyPayPage
                ? window.location.pathname
                : window.location.href
              : null
          );
        }}
      >
        {appContent}
      </Sentry.ErrorBoundary>
    </ThemeProvider>
  );
}
