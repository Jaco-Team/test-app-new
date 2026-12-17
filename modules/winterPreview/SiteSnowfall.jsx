import useMediaQuery from '@mui/material/useMediaQuery';
import dynamic from 'next/dynamic';

const Snowfall = dynamic(() => import('./Snowfall'), { ssr: false });

const settings = {
  shape: 'mixed',
  intensity: 10,
  density: 10,
  speed: 2,
  size: 3,
  direction: 0,
};

export default function SiteSnowfall() {
  const allowMotion = useMediaQuery('(prefers-reduced-motion: no-preference)');
  return allowMotion ? <Snowfall settings={settings} /> : null;
}
