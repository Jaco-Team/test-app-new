import { setCdnFallbackListener } from '@/storefront/shared/media/cdnImageRoute';
import { trackUmami } from '@/site/shared/analytics/umami';

export * from '@/storefront/shared/media/cdnImageRoute';

setCdnFallbackListener((host, reason) => {
  if (!window.umami?.track) return false;
  trackUmami('image_cdn_fallback', { host, reason });
  return true;
});
