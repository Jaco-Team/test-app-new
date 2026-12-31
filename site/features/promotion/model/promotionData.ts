import type {
  Banner,
  Product,
  Category,
} from '@/site/entities/session/model/contracts';
import { dish } from '@/site/entities/session/model/productData';
import { useHomeStore } from '@/site/entities/session';
import { normalizeItemImageName } from '@/site/shared/media/itemImage';

export function getPromotionMedia(banner: Banner) {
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
function indexCatalog(allItems: Product[], catalog: Category[]) {
  const items = new Map<string, Product>(
    (allItems ?? []).map((item) => [String(item.id), item])
  );
  for (const group of catalog ?? []) {
    for (const item of group.items ?? []) {
      const current = items.get(String(item.id));
      items.set(String(item.id), {
        ...current,
        ...item,
        price: current?.price ?? item.price,
      });
    }
  }
  return items;
}

function resolveItems(banner: Banner, items: Map<string, Product>) {
  const { typePromo, openBannerItems } = useHomeStore
    .getState()
    .dataForActia(banner);
  const type = Number(typePromo);
  return openBannerItems.flatMap((row) => {
    const id = type === 3 ? row?.id : (row?.item_id ?? row?.id);
    if (!id) return [];
    const product = items.get(String(id));
    // В dataForActia может ещё остаться товар предыдущего города.
    if (!product && items.size && !type) return [];
    // Цена в условиях подарка или спецпредложения важнее цены каталога, включая 0.
    const price = type
      ? (row.price ?? product?.price)
      : (product?.price ?? row.price);
    return [{ ...row, ...product, id: product?.id ?? id, price }];
  });
}

export function getPromotionItems(
  banner: Banner,
  allItems: Product[],
  catalog: Category[]
) {
  return resolveItems(banner, indexCatalog(allItems, catalog));
}

function promotionFromBanner(banner: Banner, products: Map<string, Product>) {
  const items = resolveItems(banner, products).map((item) => ({
    ...dish(item),
    price: String(item.price ?? 0),
  }));
  const media = getPromotionMedia(banner);
  const type = Number(banner.info?.promo_action);
  const details = {
    name: banner.info?.name ?? '',
    city_id: banner.info?.city_id,
  };
  const info =
    type === 2
      ? { ...details, promo_action: 2 as const, items_add: items }
      : type === 3
        ? { ...details, promo_action: 3 as const, items_on_price: items }
        : type === 1
          ? { ...details, promo_action: 1 as const }
          : undefined;

  return {
    id: String(banner.id),
    slug: String(banner.link ?? '')
      .trim()
      .toLowerCase(),
    title: banner.title || banner.name || '',
    text: banner.text || '',
    promoCode:
      banner.promo_name ||
      String(banner.text).match(
        /промокод(?:\s|&nbsp;)*<strong>\s*([А-ЯЁ]+)\s*<\/strong>/iu
      )?.[1],
    img: media?.imageWide || '',
    mobileImg: media?.image || '',
    webp: media?.imageWideWebp,
    mobileWebp: media?.imageWebp,
    info,
    items,
  };
}

export function promotionsFromBanners(
  banners: Banner[],
  allItems: Product[],
  catalog: Category[]
) {
  const products = indexCatalog(allItems, catalog);
  return banners.map((banner) => promotionFromBanner(banner, products));
}
