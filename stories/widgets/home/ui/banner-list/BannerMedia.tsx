import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@/ui/PageMaterial';
import { CdnImage } from '@/components/CdnPicture';
import type { Banner } from './model/types';

interface BannerMediaProps {
  banner: Banner;
  mobile: boolean;
  active: boolean;
  modal?: boolean;
  paused?: boolean;
  onEnded?: () => void;
  onUnavailable?: () => void;
}

export function BannerMedia({ banner, mobile, active, modal, paused, onEnded, onUnavailable }: BannerMediaProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
  const [unavailable, setUnavailable] = useState<string>();
  const video = banner.type_illustration === 'video' && (mobile ? banner.videoMobile || banner.video : banner.video);
  const src = video && video !== unavailable ? video : undefined;
  const image = mobile ? banner.image : banner.imageWide || banner.image;
  const className = mobile && !modal ? 'item_banner_image' : undefined;

  useEffect(() => {
    const element = ref.current;
    if (!element || !src || !active) return;
    if (paused || reduce) {
      element.pause();
      return;
    }
    let disposed = false;
    const fallback = () => { if (!disposed) setUnavailable(src); };
    const timer = window.setTimeout(fallback, 5000);
    element.play().then(() => clearTimeout(timer)).catch(fallback);
    return () => {
      disposed = true;
      clearTimeout(timer);
      element.pause();
    };
  }, [src, active, paused, reduce]);

  useEffect(() => {
    if (active && !src && banner.type_illustration === 'video') onUnavailable?.();
  }, [src, active, onUnavailable, banner.type_illustration]);

  if (src) {
    return (
      <video ref={ref} key={src} src={src} poster={image} className={className} aria-label={banner.title}
        muted playsInline loop={modal} preload={active ? 'auto' : 'metadata'}
        onError={() => setUnavailable(src)} onEnded={active ? onEnded : undefined} />
    );
  }
  if (modal) return <CdnImage alt="" src={image} />;
  return (
    <picture className="home-banner">
      {banner.imageWide && <source media="(min-width: 668px)" srcSet={banner.imageWide} />}
      <img className={className} src={banner.image} alt={banner.title} draggable={false} />
    </picture>
  );
}
