import CdnPicture from '@/components/CdnPicture';
import { getItemImageSrcSet, getItemImageUrl } from '@/utils/itemImage';

export default function productImage({ img_app }) {
  const sizes = '(max-width: 667px) 23.9316vw, 10.108vw';
  return (
    <CdnPicture>
      <source type="image/webp" srcSet={getItemImageSrcSet(img_app, 'webp', 'thumbnail')} sizes={sizes} />
      <source type="image/jpeg" srcSet={getItemImageSrcSet(img_app, 'jpg', 'thumbnail')} sizes={sizes} />
      <img src={getItemImageUrl(img_app)} alt="" width={366} height={366} loading="lazy" />
    </CdnPicture>
  );
}
