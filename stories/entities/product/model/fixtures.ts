import { productPhoto } from '@stories/shared/lib/storybook/productPhoto';
import type { ProductItem } from '@/storefront/entities/product';
import { groups, tags, page } from './catalog.togliatti.json';
import recommendations from './recommendations.json';
import { foodValues } from './nutrition.togliatti';

export { tags, page };

// Порядок выдачи карточки блюда для гостя с пустой корзиной, без привязки к кафе.
export const recommendationsByCity: Record<
  keyof typeof recommendations,
  Record<string, string[]>
> = recommendations;

// Снимок каталога для Storybook. Цены и составы не обновляются по сети.
type Sample = ProductItem & { rollIds?: string[] };
const items = new Map<string, Sample>(
  groups.flatMap((group) => group.items.map((item) => [item.id, item] as const))
);

function findProduct(id: string) {
  const product = items.get(id);
  if (!product) throw new Error(`В примере каталога нет товара ${id}`);
  return product;
}

function getSample(
  id: string,
  resolveImage: (name: string) => string
): ProductItem {
  const { rollIds, ...product } = findProduct(id);
  return {
    ...product,
    ...foodValues(product),
    recommendationIds: recommendationsByCity.togliatti[id],
    img_app: resolveImage(product.img_app),
    rollsData: rollIds?.map((rollId) => {
      const roll = findProduct(rollId);
      return {
        id: Number(rollId),
        name: roll.name,
        description: roll.marc_desc || roll.tmp_desc,
        image: resolveImage(roll.img_app),
        weight: Number(roll.weight),
        ...foodValues(roll),
      };
    }),
  };
}

export const sampleProduct = (id: string) => getSample(id, productPhoto);
export const sampleProductForCdn = (id: string) =>
  getSample(id, (name) => name);

export const sampleGroups = groups.map(
  ({ id, main_id, name, short_name, items }) => ({
    id,
    main_id,
    name,
    short_name,
    items: items.map((item) => sampleProduct(item.id)),
  })
);
