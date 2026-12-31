import type {
  ProductItem,
  RollItem,
} from '@stories/entities/product/ui/product-card/model/types';

import type { Product, Id } from '@/site/entities/session/model/contracts';

type ApiNumber = Id | null;
type ProductDto = Omit<Product, 'price' | 'weight' | 'items'> & {
  weight?: ApiNumber;
  price?: ApiNumber;
  items?: ProductDto[];
};

// get_item отдаёт БЖУ на 100 г. Для отдельных городов дробная часть записана через запятую.
function number(value?: ApiNumber) {
  const text = String(value ?? '')
    .replace(/\s/g, '')
    .replace(',', '.');
  return text && Number.isFinite(Number(text)) ? Number(text) : undefined;
}

export function dish(item: ProductDto): ProductItem {
  const proteins = number(item.protein);
  const fats = number(item.fat);
  const carbohydrates = number(item.carbohydrates);
  return {
    id: String(item.id),
    name: item.name ?? '',
    cat_id: String(item.cat_id ?? ''),
    cat_name: item.cat_name ?? '',
    tmp_desc: item.tmp_desc ?? '',
    marc_desc: item.marc_desc ?? '',
    marc_desc_full: item.marc_desc_full ?? '',
    ingredients: item.tmp_desc ?? '',
    img_app: item.img_app ?? '',
    link: item.link ?? '',
    tags: Array.isArray(item.tags) ? item.tags.map(Number) : [],
    count_part_new:
      item.count_part_new == null ? undefined : String(item.count_part_new),
    count_part: String(item.count_part ?? ''),
    size_pizza: String(item.size_pizza ?? ''),
    weight: String(number(item.weight) ?? ''),
    price: String(number(item.price) ?? ''),
    is_new: String(item.is_new ?? 0),
    is_hit: String(item.is_hit ?? 0),
    is_updated: String(item.is_updated ?? 0),
    calories: number(item.kkal),
    nutrition:
      proteins == null && fats == null && carbohydrates == null
        ? undefined
        : { proteins, fats, carbohydrates },
  };
}

export function productData(item: ProductDto) {
  const product = dish(item);
  const catalog = Array.isArray(item.items)
    ? item.items.filter((roll) => roll?.name).map(dish)
    : [];
  product.rollsData = catalog.map((roll): RollItem => ({
    id: Number(roll.id),
    name: roll.name,
    description: roll.marc_desc || roll.tmp_desc,
    image: roll.img_app,
    weight: number(roll.weight),
    calories: roll.calories,
    ingredients: roll.ingredients,
    nutrition: roll.nutrition,
  }));
  return { product, catalog };
}
