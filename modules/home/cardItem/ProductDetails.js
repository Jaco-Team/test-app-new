import { useMemo } from 'react';
import { useFlagContext } from 'yandex-metrica-ab-react';
import { ProductDialog } from '@stories/entities/product/ui/product-modal/ProductDialog';
import CdnPicture from '@/components/CdnPicture';
import { useHomeStore, useCartStore, useCitiesStore, useFooterStore } from '@/components/store';
import RecommendationMobileList from '@/modules/recommendations/recommendationMobileList';
import { getExtraCount, getExtraItemId } from '@/utils/cartExtras';
import { getItemImageSrcSet, getItemImageUrl, hasItemImage, DEFAULT_ITEM_IMAGE_SRC } from '@/utils/itemImage';
import { reachGoalSplit } from '@/utils/metrika';
import { isRecommendationsEnabled } from '@/utils/recommendations';
import { BREAKPOINTS } from '@/utils/breakpoints';
import { productData } from './productData';
import useItemImageState from './useItemImageState';

function track(item, goal) {
  const data = { city: useCitiesStore.getState().thisCityRu, tovar: item.name, category: item.cat_name };
  const platform = window.matchMedia(`(max-width: ${BREAKPOINTS.mobileMax}px)`).matches ? 'mobile' : 'pc';
  reachGoalSplit(goal, { ...data, platform, view: 'Модалка товара' }, data);
}

function changeQuantity(item, add) {
  const { items, plus, minus } = useCartStore.getState();
  const id = Number(item.id);
  const previous = getExtraCount(items, id);
  if (add) plus(item.id, item.cat_id);
  else minus(item.id);
  // Ограничение количества и проверка приборов выполняются в store.
  if (getExtraCount(useCartStore.getState().items, id) === previous) return;

  track(item, add ? 'add_to_cart' : 'remove_from_cart');
  const product = { id: item.id, name: item.name, category: item.cat_name, quantity: 1, position: 1 };
  if (add) product.price = item.price;
  window.ymDataLayer?.push({
    ecommerce: { currencyCode: 'RUB', [add ? 'add' : 'remove']: { products: [product] } },
  });
}

function recommendationsFor(item, city, cart) {
  if (!Array.isArray(item.recommendations) || !item.recommendations.length || !isRecommendationsEnabled('item_page')) {
    return null;
  }
  const context = { city, recUuid: item.rec_uuid || '', surface: 'item_page' };
  return (
    <RecommendationMobileList
      recommendations={item.recommendations}
      recUuid={context.recUuid}
      getCount={row => getExtraCount(cart, getExtraItemId(row))}
      onRemove={row => useCartStore.getState().minus(getExtraItemId(row))}
      onAdd={(row, event, position) => {
        useCartStore.getState().addRecommendationToCart(row, { ...context, position });
      }}
      onOpen={(row, event, position) => {
        const itemId = getExtraItemId(row);
        if (!itemId) return;
        useCartStore.getState().trackRecommendationAction({ ...context, itemId, action: 'opened', position });
        useHomeStore.getState().getItem('home', city, itemId, null, { forgetCurrentItem: true });
      }}
    />
  );
}

export default function ProductDetails({ item, nested = false }) {
  const { product, catalog } = useMemo(() => productData(item), [item]);
  const city = useCitiesStore(state => state.thisCity);
  const links = useFooterStore(state => state.links);
  const cart = useCartStore(state => state.items);
  const count = getExtraCount(cart, Number(product.id));
  const section = useHomeStore(state => nested ? state.typeModal_dop : state.typeModal);
  const { ready, value } = useFlagContext('cart_cta_variant', true);
  const heroUrl = getItemImageUrl(product.img_app, '732x732');
  const heroImage = useItemImageState(heroUrl, hasItemImage(product.img_app), true);

  function renderImage({ src, alt, role, mobile }) {
    const hero = role === 'hero';
    const failed = hero && heroImage.hasError;
    const sizes = hero
      ? mobile ? '86.3248vw' : '(max-width: 990px) 56.3636vw, 44.7655vw'
      : mobile ? '31.6239vw' : '(max-width: 990px) 10.9091vw, 8.6643vw';
    const width = hero ? 732 : 366;
    return (
      <CdnPicture className={hero ? 'ImgItem_picture' : undefined}>
        <source type="image/webp" srcSet={failed ? undefined : getItemImageSrcSet(src, 'webp', role)} sizes={sizes} />
        <source type="image/jpeg" srcSet={failed ? undefined : getItemImageSrcSet(src, 'jpg', role)} sizes={sizes} />
        <img
          src={failed ? DEFAULT_ITEM_IMAGE_SRC : hero ? heroUrl : getItemImageUrl(src)}
          alt={alt} width={width} height={width}
          loading={hero ? 'eager' : 'lazy'} fetchPriority={hero ? 'high' : 'auto'} decoding="async"
          className={hero && !heroImage.isLoading ? 'ImgItem_image_visible' : undefined}
          onLoad={hero ? heroImage.onLoad : undefined}
          onError={hero ? heroImage.onError : undefined}
        />
      </CdnPicture>
    );
  }

  return (
    <ProductDialog
      product={product}
      catalog={catalog}
      section={section}
      nested={nested}
      count={count}
      heroLoading={heroImage.isLoading}
      renderImage={renderImage}
      allergensUrl={typeof links === 'string' ? links : links?.link_allergens}
      ctaVariant={ready ? value : 'control'}
      recommendations={!nested && count > 0 && recommendationsFor(item, city, cart)}
      onSectionChange={next => {
        const home = useHomeStore.getState();
        if (nested) home.navigate_dop(next);
        else home.navigate(next);
        if (next === 'set') track(item, 'sostav_seta');
      }}
      onSelectRoll={id => useHomeStore.getState().getItem('home', city, id, 'set')}
      onQuantityChange={next => changeQuantity(item, next > count)}
      onClose={() => {
        const home = useHomeStore.getState();
        if (nested) home.closeItemModal();
        else if (!home.openItemCard) home.closeModal();
      }}
    />
  );
}
