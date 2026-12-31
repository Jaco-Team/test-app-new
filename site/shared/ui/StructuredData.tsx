import Head from 'next/head';
import { serializeStructuredData } from '@/site/shared/seo/structuredData';

export default function StructuredData({ data }: { data: unknown }) {
  if (!data) return null;
  return (
    <Head>
      <script
        key="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeStructuredData(data) }}
      />
    </Head>
  );
}
