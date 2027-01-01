import type { GetServerSidePropsContext } from 'next';
import WinterPreview from '@/storefront/shared/ui/winter/WinterPreview';
import { isSupportedCity } from '@/site/shared/lib/cityCart';
import Home, { getServerSideProps as getHomeProps } from './index';

const robots = 'noindex, nofollow';

export default function WinterHome(props: React.ComponentProps<typeof Home>) {
  return (
    <WinterPreview>
      <Home {...props} robots={robots} />
    </WinterPreview>
  );
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
  context.res.setHeader('X-Robots-Tag', robots);
  if (!isSupportedCity(context.params?.city)) return { notFound: true };

  const result = await getHomeProps(context);
  if (result.redirect) return { notFound: true };
  return result;
}
