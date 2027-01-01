type Id = string | number;
type CatalogProduct = {
  id?: Id;
  price?: Id | null;
  type?: Id;
  cat_id?: Id;
  is_show?: Id;
  show_site?: Id;
};
type Line = { item_id?: Id; id?: Id; count?: Id; type?: Id; cat_id?: Id };
type Rule = { item_id?: Id; dop_item_id?: Id; max_count?: Id };

const singleItems = new Set([231, 232, 233, 351]);

export const isUtensil = (id: number) => id === 17 || id === 237;

export function itemQuantityLimit(id: number) {
  return singleItems.has(id) ? 1 : 99;
}

export function isCartProductAvailable(product: CatalogProduct) {
  const id = Number(product?.id);
  const price = Number(product?.price);
  return (
    (typeof product?.id === 'number' || typeof product?.id === 'string') &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    (typeof product.price === 'number' || typeof product.price === 'string') &&
    String(product.price).trim() !== '' &&
    Number.isFinite(price) &&
    (price > 0 ||
      (price === 0 &&
        (isUtensil(id) || [3, 4].includes(Number(product.type))))) &&
    Number(product.is_show ?? 1) === 1 &&
    (id === 17 || id === 351 || Number(product.show_site ?? 1) === 1)
  );
}

// Абсолютный максимум для каждого вида прибора. Показанные в интерфейсе
// копии строк не участвуют. Минус один в справочнике снимает лимит блюда.
export function utensilLimits(
  items: readonly Line[],
  gifts: readonly Line[],
  rules: readonly Rule[]
) {
  const counts = new Map<number, number>();
  for (const rows of [items, gifts]) {
    for (const row of rows) {
      const id = Number(row.item_id ?? row.id);
      const count = Number(row.count);
      if (
        isUtensil(id) ||
        [5, 6, 7].includes(Number(row.cat_id)) ||
        [3, 4].includes(Number(row.type)) ||
        !Number.isSafeInteger(count) ||
        count < 1
      )
        continue;
      counts.set(id, (counts.get(id) ?? 0) + count);
    }
  }
  const limits: Record<number, number> = { 17: 0, 237: 0 };
  for (const rule of Array.isArray(rules) ? rules : []) {
    if (!rule) continue;
    const id = Number(rule.dop_item_id);
    const count = counts.get(Number(rule.item_id));
    const max = Number(rule.max_count);
    if (!isUtensil(id) || !count || !Number.isSafeInteger(max) || max < -1)
      continue;
    limits[id] =
      max === -1
        ? itemQuantityLimit(id)
        : Math.min(itemQuantityLimit(id), limits[id] + count * max);
  }
  return limits;
}
