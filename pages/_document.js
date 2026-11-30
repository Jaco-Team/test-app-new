import { Html, Head, Main, NextScript } from 'next/document';
import { roboto } from '@/ui/Font.js';
import { earlyCategoryClickScript } from '@/utils/earlyCategoryClick';
export default function Document() {
  // Runtime env фронта (OpenBao frontend-runtime): без него трекер не подключается.
  const umamiWebsiteId = process.env.UMAMI_WEBSITE_ID;
  const umamiDomains = process.env.UMAMI_DOMAINS;

  return (
    <Html
      lang="ru"
      data-scroll="0"
      data-umami-website-id={umamiWebsiteId || undefined}
      data-umami-domains={umamiDomains || undefined}
      data-ym-analytics-counters={process.env.YM_ANALYTICS_ONLY_COUNTER_IDS || undefined}
    >
      <Head>
        <script
          id="early-category-click-guard"
          dangerouslySetInnerHTML={{ __html: earlyCategoryClickScript }}
        />
      </Head>

      <body className={roboto.variable}>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
