import WinterPreview from '@/modules/winterPreview/WinterPreview';
import { isSupportedCity } from '@/utils/cityCart';
import Home, { getServerSideProps as getHomeProps } from './index';

const robots = 'noindex, nofollow';

export default function WinterHome(props) {
  return (
    <WinterPreview>
      <Home {...props} robots={robots} />
    </WinterPreview>
  );
}

export async function getServerSideProps(context) {
  context.res.setHeader('X-Robots-Tag', robots);
  if (!isSupportedCity(context.params.city)) return { notFound: true };

  const result = await getHomeProps(context);
  if (result.redirect) return { notFound: true };
  return result;
}
