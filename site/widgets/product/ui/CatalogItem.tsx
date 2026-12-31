import type { Product } from '@/site/entities/session/model/contracts';
import { memo } from 'react';
import { useFlagContext } from 'yandex-metrica-ab-react';
import { CatalogCardView } from '@stories/entities/product/ui/product-card/CatalogCardView';
import CdnPicture from '@/site/shared/ui/CdnPicture';
import { useHomeStore, useCitiesStore } from '@/site/entities/session';
import { changeProductQuantity } from '../model/productActions';
import {
  getItemImageSrcSet,
  getItemImageUrl,
} from '@/site/shared/media/itemImage';
import { dish } from '@/site/entities/session/model/productData';

interface CatalogItemProps {
  item: Product;
  mobile: boolean;
  count: number;
  isPriority: boolean;
}

export default memo(function CatalogItem({
  item,
  mobile,
  count,
  isPriority,
}: CatalogItemProps) {
  const { ready, value } = useFlagContext('cart_cta_variant', true);
  const base = mobile ? process.env.NEXT_PUBLIC_VK_IMG : undefined;
  const sizes = mobile ? '42.735vw' : '(max-width: 990px) 30vw, 21.66065vw';

  return (
    <CatalogCardView
      item={dish(item)}
      mobile={mobile}
      anchor={item.link}
      count={count}
      ctaVariant={ready && value === 'cta_text_price' ? value : 'control'}
      changeQuantity={(next) =>
        changeProductQuantity(item, next > count, 'Главная')
      }
      onOpen={() => {
        const city = useCitiesStore.getState().thisCity;
        if (city && item.id != null)
          useHomeStore.getState().getItem('home', city, item.id);
      }}
      image={
        <CdnPicture
          image={{
            alt: item.name ?? '',
            src: getItemImageUrl(item.img_app, '585x585', 'jpg', base),
            width: 2000,
            height: 2000,
            loading: isPriority ? 'eager' : 'lazy',
            fetchPriority: isPriority ? 'high' : 'auto',
            decoding: 'async',
          }}
        >
          <source
            type="image/webp"
            srcSet={getItemImageSrcSet(item.img_app, 'webp', 'card', base)}
            sizes={sizes}
          />
          <source
            type="image/jpeg"
            srcSet={getItemImageSrcSet(item.img_app, 'jpg', 'card', base)}
            sizes={sizes}
          />
        </CdnPicture>
      }
    />
  );
});
