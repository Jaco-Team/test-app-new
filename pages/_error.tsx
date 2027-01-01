import * as Sentry from '@sentry/nextjs';
import type { NextPageContext } from 'next';
import NextError from 'next/error';
import { ServerError } from '@/storefront/pages/service/ui/ServerError';

function CustomErrorComponent({ statusCode }: { statusCode: number }) {
  return <ServerError statusCode={statusCode} />;
}

CustomErrorComponent.getInitialProps = async (contextData: NextPageContext) => {
  await Sentry.captureUnderscoreErrorException(contextData);
  return NextError.getInitialProps(contextData);
};

export default CustomErrorComponent;
