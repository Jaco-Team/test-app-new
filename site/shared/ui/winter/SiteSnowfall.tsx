import useMediaQuery from '@mui/material/useMediaQuery';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';

import {
  winterPreviewPath,
  winterThemeEnabled,
} from '@/storefront/shared/ui/winter/winterTheme';

const HeaderSnowfall = dynamic(
  () => import('@/storefront/shared/ui/winter/HeaderSnowfall'),
  {
    ssr: false,
  }
);

const settings = {
  shape: 'mixed',
  intensity: 10,
  density: 10,
  speed: 2,
  size: 3,
  direction: 0,
};

export default function SiteSnowfall() {
  const { pathname } = useRouter();
  const allowMotion = useMediaQuery('(prefers-reduced-motion: no-preference)');
  if (!winterThemeEnabled || !allowMotion || pathname === winterPreviewPath)
    return null;

  return <HeaderSnowfall settings={settings} />;
}
