import * as Sentry from '@sentry/nextjs';
import NextError from 'next/error';
import { ServerError } from '@stories/pages/service/ui/ServerError';

function CustomErrorComponent({ statusCode }) {
  return <ServerError statusCode={statusCode} />;
}

CustomErrorComponent.getInitialProps = async (contextData) => {
  await Sentry.captureUnderscoreErrorException(contextData);
  return NextError.getInitialProps(contextData);
};

export default CustomErrorComponent;
