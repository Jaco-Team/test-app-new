import Head from 'next/head';

import CafeFeedbackFlow from '@/site/pages/cafe-feedback/ui/CafeFeedbackFlow';
import { createCafeFeedbackServerSideProps } from '@/site/pages/cafe-feedback/api/cafeFeedbackPage';

export default function CafeFeedbackEmojiPage({
  token,
  uiVariant,
}: React.ComponentProps<typeof CafeFeedbackFlow>) {
  return (
    <>
      <Head>
        <title>Оценка чистоты кафе — Жако</title>
        <meta content="noindex,nofollow" name="robots" />
      </Head>
      <CafeFeedbackFlow token={token} uiVariant={uiVariant} />
    </>
  );
}

export const getServerSideProps = createCafeFeedbackServerSideProps('emoji');
