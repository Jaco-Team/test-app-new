import type { ProductItem } from '../ui/product-card/model/types';

const numberFormat = new Intl.NumberFormat('ru-RU');
const hidePieces = new Set(['5', '6', '7', '15']);
const weightAsPieces = new Set(['17', '237']);

function withUnit(value: string, unit: string) {
  const numeric = Number(value?.replace(/\s/g, '').replace(',', '.'));
  return numeric > 0 ? `${numberFormat.format(numeric)} ${unit}` : '';
}

export function productDetails(product: ProductItem) {
  const { cat_id, id, count_part, count_part_new, size_pizza, weight } = product;
  const isPizza = cat_id === '14';
  const unit = weightAsPieces.has(id) ? 'шт.' : cat_id === '6' ? 'л' : 'г';
  return {
    rolls: cat_id === '4' && count_part_new,
    pieces: !hidePieces.has(cat_id) && (isPizza ? withUnit(size_pizza, 'см') : withUnit(count_part, 'шт.')),
    weight: withUnit(weight, unit),
  };
}

export function productInfo(product: ProductItem) {
  return Object.values(productDetails(product)).filter(Boolean).join(' · ');
}

export function productPrice(price: string) {
  return `${numberFormat.format(Number(price) || 0)} ₽`;
}
