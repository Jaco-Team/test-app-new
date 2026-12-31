import Head from 'next/head';
import NextError from 'next/error';

export function ServerError({ statusCode }: { statusCode: number }) {
  return (
    <>
      <Head>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <NextError statusCode={statusCode} />
    </>
  );
}
