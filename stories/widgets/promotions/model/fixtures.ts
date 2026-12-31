import { sampleGroups } from '@stories/entities/product/model/fixtures';
import samaraPrices from '@stories/entities/product/model/prices.samara.json';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import togliatti from './promotions.togliatti.json';
import samara from './promotions.samara.json';

export interface Promotion {
  id: string;
  slug: string;
  title: string;
  img: string;
  mobileImg: string;
  text: string;
  promoCode?: string;
  info?:
    | { promo_action: 1; name: string }
    | { promo_action: 2; name: string; items_add: ProductItem[] }
    | { promo_action: 3; name: string; items_on_price: ProductItem[] };
  items: ProductItem[];
}

const files = import.meta.glob<string | { src: string }>(
  ['../../../shared/lib/storybook/assets/banners/*', '../../../shared/lib/storybook/assets/birthday*.jpg'],
  { eager: true, import: 'default' }
);

function illustration(name: string) {
  const file = files[`../../../shared/lib/storybook/assets/${name}`];
  if (!file) throw new Error(`Отсутствует баннер ${name}`);
  return typeof file === 'string' ? file : file.src;
}

const catalog = sampleGroups.flatMap(({ items }) => items);
const prices: Record<string, string> = samaraPrices;
const samaraCatalog = catalog.filter((item) => item.id in prices)
  .map((item) => ({ ...item, price: prices[item.id] }));

export function promotionCatalog(city: string) {
  return city === 'Самара' ? samaraCatalog : catalog;
}

// Публичный список /[city]/akcii, отфильтрованный по is_active_actii.
// В этих акциях info пустой, поэтому dataForActia берёт товары из item[].item_id.
function offersForCity(offers: typeof togliatti, products: ProductItem[]): Promotion[] {
  const byId = new Map(products.map((item) => [item.id, item]));
  return offers.map(({ items, img, mobileImg, ...offer }) => ({
    ...offer,
    items: items.map((id) => {
      const item = byId.get(id);
      if (!item) throw new Error(`Нет товара ${id} для акции ${offer.slug}`);
      return item;
    }),
    img: illustration(img),
    mobileImg: illustration(mobileImg),
  }));
}

export const promotions = offersForCity(togliatti, catalog);
const samaraPromotions = offersForCity(samara, samaraCatalog);

export function promotionsForCity(city: string) {
  return city === 'Самара' ? samaraPromotions : promotions;
}

export const comboPromotion = promotions.find(({ slug }) => slug === 'MAMBO')!;
export const birthdayPromotion = promotions.find(({ slug }) => slug === 'S_dnem_rozhdeniia')!;
