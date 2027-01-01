import values from './nutrition.togliatti.json';
import type { ProductItem } from '@/storefront/entities/product';

// Снимок карточек сайта. В каждой строке ккал, белки, жиры и углеводы на 100 г.
const byProduct: Record<string, number[]> = values;

export function foodValues(product: ProductItem) {
  const values = byProduct[product.id];
  if (!values) return {};
  const [calories, proteins, fats, carbohydrates] = values;
  return {
    calories,
    ingredients: product.tmp_desc,
    nutrition: { proteins, fats, carbohydrates },
  };
}
