import CdnPicture from '@/site/shared/ui/CdnPicture';
import {
  getItemImageSrcSet,
  getItemImageUrl,
} from '@/storefront/shared/media/itemImage';

export default function productImage({ img_app }: { img_app?: string }) {
  const sizes = '(max-width: 667px) 23.9316vw, 10.108vw';
  return (
    <CdnPicture
      image={{
        src: getItemImageUrl(img_app),
        alt: '',
        width: 366,
        height: 366,
        loading: 'lazy',
      }}
    >
      <source
        type="image/webp"
        srcSet={getItemImageSrcSet(img_app, 'webp', 'thumbnail')}
        sizes={sizes}
      />
      <source
        type="image/jpeg"
        srcSet={getItemImageSrcSet(img_app, 'jpg', 'thumbnail')}
        sizes={sizes}
      />
    </CdnPicture>
  );
}
