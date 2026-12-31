import { useHomeStore } from '@/components/store';
import { normalizeItemImageName } from '@/utils/itemImage';

export function getPromotionMedia(banner) {
  const key = normalizeItemImageName(banner?.img);
  if (!key) return null;
  const src = (process.env.NEXT_PUBLIC_YANDEX_STORAGE || '') + key;
  return {
    image: src + '_1000x500.jpg',
    imageWebp: src + '_1000x500.webp',
    imageWide: src + '_3700x1000.jpg',
    imageWideWebp: src + '_3700x1000.webp',
    video: src + '_video_1920x1080.mp4',
    videoMobile: src + '_video_1080x1920.mp4',
  };
}

// До загрузки категорий поля товара берём из SSR конкретного города.
function indexCatalog(allItems, catalog) {
  const items = new Map((allItems ?? []).map(item => [String(item.id), item]));
  for (const group of catalog ?? []) {
    for (const item of group.items ?? []) {
      const current = items.get(String(item.id));
      items.set(String(item.id), { ...current, ...item, price: current?.price ?? item.price });
    }
  }
  return items;
}

function resolveItems(banner, items) {
  const { typePromo, openBannerItems } = useHomeStore.getState().dataForActia(banner);
  const type = Number(typePromo);
  return openBannerItems.flatMap((row) => {
    const id = type === 3 ? row?.id : row?.item_id ?? row?.id;
    if (!id) return [];
    const product = items.get(String(id));
    // В dataForActia может ещё остаться товар предыдущего города.
    if (!product && items.size && !type) return [];
    // Цена в условиях подарка или спецпредложения важнее цены каталога, включая 0.
    const price = type ? row.price ?? product?.price : product?.price ?? row.price;
    return [{ ...row, ...product, id: product?.id ?? id, price }];
  });
}

export function getPromotionItems(banner, allItems, catalog) {
  return resolveItems(banner, indexCatalog(allItems, catalog));
}

function promotionFromBanner(banner, products) {
  const items = resolveItems(banner, products).map(item => ({
    ...item,
    id: String(item.id),
    price: String(item.price ?? 0),
  }));
  const media = getPromotionMedia(banner);
  const type = Number(banner.info?.promo_action);
  const info = type ? { promo_action: type, name: banner.info.name, city_id: banner.info.city_id } : undefined;
  if (type === 2) info.items_add = items;
  if (type === 3) info.items_on_price = items;

  return {
    id: String(banner.id),
    slug: String(banner.link ?? '').trim().toLowerCase(),
    title: banner.title || banner.name,
    text: banner.text || '',
    promoCode: banner.promo_name || String(banner.text).match(/промокод(?:\s|&nbsp;)*<strong>\s*([А-ЯЁ]+)\s*<\/strong>/iu)?.[1],
    img: media?.imageWide || '',
    mobileImg: media?.image || '',
    webp: media?.imageWideWebp,
    mobileWebp: media?.imageWebp,
    info,
    items,
  };
}

export function promotionsFromBanners(banners, allItems, catalog) {
  const products = indexCatalog(allItems, catalog);
  return banners.map(banner => promotionFromBanner(banner, products));
}
