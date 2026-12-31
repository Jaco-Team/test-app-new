import type { Product } from '@/site/entities/session/model/contracts';
import type { RenderProductImage } from '@stories/entities/product/ui/product-modal/model/types';
import { useMemo } from 'react';
import { useFlagContext } from 'yandex-metrica-ab-react';
import { ProductDialog } from '@stories/entities/product/ui/product-modal/ProductDialog';
import CdnPicture from '@/site/shared/ui/CdnPicture';
import {
  useHomeStore,
  useCartStore,
  useCitiesStore,
  useFooterStore,
} from '@/site/entities/session';
import RecommendationMobileList from '@/site/features/recommendations/ui/recommendationMobileList';
import { getExtraCount, getExtraItemId } from '@/site/shared/lib/cartExtras';
import {
  getItemImageSrcSet,
  getItemImageUrl,
  hasItemImage,
  DEFAULT_ITEM_IMAGE_SRC,
} from '@/site/shared/media/itemImage';
import {
  changeProductQuantity,
  trackProductGoal,
} from '../model/productActions';
import { isRecommendationsEnabled } from '@/site/shared/lib/recommendations';
import { productData } from '@/site/entities/session/model/productData';
import useItemImageState from '../model/useItemImageState';

function recommendationsFor(
  item: Product,
  city: string,
  cart: Product[],
  allItems: Product[]
) {
  if (
    !Array.isArray(item.recommendations) ||
    !item.recommendations.length ||
    !isRecommendationsEnabled('item_page')
  ) {
    return null;
  }
  const context = { city, recUuid: item.rec_uuid || '', surface: 'item_page' };
  return (
    <RecommendationMobileList
      recommendations={item.recommendations}
      catalog={allItems}
      recUuid={context.recUuid}
      getCount={(row) => getExtraCount(cart, getExtraItemId(row))}
      getLimit={(row) =>
        useCartStore.getState().check_max_count(getExtraItemId(row))
      }
      onRemove={(row) => useCartStore.getState().minus(getExtraItemId(row))}
      onAdd={(row, _event, position) => {
        useCartStore
          .getState()
          .addRecommendationToCart(row, { ...context, position });
      }}
      onOpen={(row, _event, position) => {
        const itemId = getExtraItemId(row);
        if (!itemId) return;
        useCartStore
          .getState()
          .trackRecommendationAction({
            ...context,
            itemId,
            action: 'opened',
            position,
          });
        useHomeStore
          .getState()
          .getItem('home', city, itemId, undefined, {
            forgetCurrentItem: true,
          });
      }}
    />
  );
}

export default function ProductDetails({
  item,
  nested = false,
}: {
  item: Product;
  nested?: boolean;
}) {
  const { product, catalog } = useMemo(() => productData(item), [item]);
  const city = useCitiesStore((state) => state.thisCity);
  const links = useFooterStore((state) => state.links);
  const [cart, allItems] = useCartStore((state) => [
    state.items,
    state.allItems,
  ]);
  const limit = useCartStore((state) => state.check_max_count(product.id));
  const count = getExtraCount(cart, Number(product.id));
  const section = useHomeStore((state) =>
    nested ? state.typeModal_dop : state.typeModal
  );
  const { ready, value } = useFlagContext('cart_cta_variant', true);
  const heroUrl = getItemImageUrl(product.img_app, '732x732');
  const heroImage = useItemImageState(
    heroUrl,
    hasItemImage(product.img_app),
    true
  );

  function renderImage({
    src,
    alt,
    role,
    mobile,
  }: Parameters<RenderProductImage>[0]) {
    const hero = role === 'hero';
    const failed = hero && heroImage.hasError;
    const sizes = hero
      ? mobile
        ? '86.3248vw'
        : '(max-width: 990px) 56.3636vw, 44.7655vw'
      : mobile
        ? '31.6239vw'
        : '(max-width: 990px) 10.9091vw, 8.6643vw';
    const width = hero ? 732 : 366;
    return (
      <CdnPicture
        className={hero ? 'ImgItem_picture' : undefined}
        image={{
          src: failed
            ? DEFAULT_ITEM_IMAGE_SRC
            : hero
              ? heroUrl
              : getItemImageUrl(src),
          alt,
          width,
          height: width,
          loading: hero ? 'eager' : 'lazy',
          fetchPriority: hero ? 'high' : 'auto',
          decoding: 'async',
          className:
            hero && !heroImage.isLoading ? 'ImgItem_image_visible' : undefined,
          onLoad: hero ? heroImage.onLoad : undefined,
          onError: hero ? heroImage.onError : undefined,
        }}
      >
        <source
          type="image/webp"
          srcSet={failed ? undefined : getItemImageSrcSet(src, 'webp', role)}
          sizes={sizes}
        />
        <source
          type="image/jpeg"
          srcSet={failed ? undefined : getItemImageSrcSet(src, 'jpg', role)}
          sizes={sizes}
        />
      </CdnPicture>
    );
  }

  return (
    <ProductDialog
      product={product}
      catalog={catalog}
      section={section === 'set' || section === 'value' ? section : 'start'}
      nested={nested}
      count={count}
      limit={limit}
      heroLoading={heroImage.isLoading}
      renderImage={renderImage}
      allergensUrl={typeof links === 'string' ? links : links?.link_allergens}
      ctaVariant={ready && value === 'cta_text_price' ? value : 'control'}
      recommendations={
        !nested &&
        count > 0 &&
        city &&
        recommendationsFor(item, city, cart, allItems)
      }
      onSectionChange={(next) => {
        const home = useHomeStore.getState();
        if (nested) home.navigate_dop(next);
        else home.navigate(next);
        if (next === 'set')
          trackProductGoal(item, 'sostav_seta', 'Модалка товара');
      }}
      onSelectRoll={(id) => {
        if (city) useHomeStore.getState().getItem('home', city, id, 'set');
      }}
      onQuantityChange={(next) =>
        changeProductQuantity(item, next > count, 'Модалка товара')
      }
      onClose={() => {
        const home = useHomeStore.getState();
        if (nested) home.closeItemModal();
        else if (!home.openItemCard) home.closeModal();
      }}
    />
  );
}
