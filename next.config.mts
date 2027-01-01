import type { NextConfig } from 'next';

import { withSentryConfig } from '@sentry/nextjs/config';
import { createSentryBuildOptions } from './config/sentryBuild.mts';

import { assertSiteEndpoints } from './config/siteEndpoints.mts';

if (process.env.NODE_ENV === 'production') assertSiteEndpoints(process.env);

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  trailingSlash: false,
  reactStrictMode: true,
  devIndicators: false,
  // В Next.js 16 нативная инжекция debugIds в Turbopack сдвигает чанки на 2 строки без коррекции .map (row: 3 -> js_invalid_sourcemap_location).
  // Отключение передаёт инжекцию и сдвиг карт штатному загрузчику Sentry после компиляции.
  turbopack: {
    debugIds: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'storage.yandexcloud.net',
        port: '',
        pathname: '**',
      },
      {
        protocol: 'https',
        hostname: 'mainimg.jacofood.ru',
        port: '',
        pathname: '**',
      },
      {
        protocol: 'https',
        hostname: 'yacdn.jacofood.ru',
        port: '',
        pathname: '**',
      },
      {
        protocol: 'https',
        hostname: 'topimg.jacofood.ru',
        port: '',
        pathname: '**',
      },
    ],
    minimumCacheTTL: 86400,
  },
  // async rewrites() {
  //   return [
  //     {
  //       source: '/sitemap.xml',
  //       destination: 'https://storage.yandexcloud.net/jacopublic/sitemap.xml',
  //     },
  //   ];
  // },
  async redirects() {
    return [
      // {
      //   source: '/',
      //   destination: '/togliatti',
      //   permanent: false,
      // },
      {
        // Захватываем все пути
        source: '/:path*',
        // Условие: если хост равен "www.example.com"
        has: [
          {
            type: 'host',
            value: 'www.jacofood.ru',
          },
        ],
        // Редиректим на домен без "www", сохраняя путь
        destination: 'https://jacofood.ru/:path*',
        // Постоянный редирект (HTTP 301)
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
};

// Injected content via Sentry wizard below
// правка 18.03.26 для glitchtip
// Старый вариант конфигурации Sentry оставлен как справка.
// export default withSentryConfig(nextConfig, {
//   silent: true,
//   widenClientFileUpload: true,
//   webpack: {
//     reactComponentAnnotation: {
//       enabled: true,
//     },
//   },
// });
// withSentryConfig(
//   nextConfig,
//   {
//     // For all available options, see:
//     // https://github.com/getsentry/sentry-webpack-plugin#options

//     org: "sentry",
//     project: "jacofood-react",
//     sentryUrl: "https://sentry.jacochef.ru/",

//     // Only print logs for uploading source maps in CI
//     silent: !process.env.CI,

//     telemetry: false,
//     // For all available options, see:
//     // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

//     // Upload a larger set of source maps for prettier stack traces (increases build time)
//     widenClientFileUpload: true,

//     // Automatically annotate React components to show their full name in breadcrumbs and session replay
//     reactComponentAnnotation: {
//       enabled: true,
//     },

//     // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
//     // This can increase your server load as well as your hosting bill.
//     // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
//     // side errors will fail.
//     tunnelRoute: "/monitoring",

//     // Hides source maps from generated client bundles
//     hideSourceMaps: true,

//     // Automatically tree-shake Sentry logger statements to reduce bundle size
//     disableLogger: true,

//     // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
//     // See the following for more information:
//     // https://docs.sentry.io/product/crons/
//     // https://vercel.com/docs/cron-jobs
//     automaticVercelMonitors: true,
//   }
// );

export default withSentryConfig(
  nextConfig,
  createSentryBuildOptions(process.env)
);
