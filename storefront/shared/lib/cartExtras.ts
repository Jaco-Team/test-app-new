import { isCartProductAvailable } from './cartLimits';

type Id = string | number;
type Product = {
  id?: Id;
  item_id?: Id;
  cat_id?: Id;
  count?: Id;
  disabled?: boolean | Id;
  type?: Id;
  price?: Id | null;
  is_show?: Id;
  show_site?: Id;
};

const utensils = new Set([17, 237]);
const serviceItemId = 351;
type CatalogList<T> =
  readonly T[] | Record<string, never> | string | null | undefined;
const list = <T>(value: CatalogList<T>): readonly T[] =>
  Array.isArray(value) ? value : [];

export function getExtraItemId(item: Product | null) {
  return Number(item?.item_id ?? item?.id);
}

export function getExtraCount(items: Product[], itemId: number) {
  return list(items).reduce((total, item) => {
    const count = Number(item?.count);
    return !item?.disabled &&
      getExtraItemId(item) === itemId &&
      Number.isFinite(count) &&
      count > 0
      ? total + count
      : total;
  }, 0);
}

// В all_items API принудительно включает служебный товар 351 и скрытые палочки 17.
export function getCityExtras<T extends Product>(
  allItems: CatalogList<T | null>
) {
  return list(allItems).filter((item): item is T => {
    if (!item) return false;
    const id = getExtraItemId(item);
    return (
      id !== serviceItemId &&
      (Number(item.cat_id) === 7 || utensils.has(id)) &&
      isCartProductAvailable({ ...item, id })
    );
  });
}

export function getCartDisplayRows<
  T extends Product,
  Row extends Product,
  Gift extends Product = Row,
>({
  cityExtras,
  needDops,
  items,
  itemsWithPromo,
  allItems,
}: {
  cityExtras: T[];
  needDops:
    Product[] | Record<string, readonly Product[]> | null | undefined | string;
  items: CatalogList<Row>;
  itemsWithPromo?: CatalogList<Gift>;
  allItems: CatalogList<T | null>;
}) {
  const cart = list(items);
  const city = new Map(
    list(cityExtras).map((item) => [getExtraItemId(item), item])
  );
  const categories = new Map(
    list(allItems).map((item) => [getExtraItemId(item), Number(item?.cat_id)])
  );
  const dishCategories = cart
    .filter((item) => !item?.disabled && Number(item?.count) > 0)
    .map((item) => categories.get(getExtraItemId(item)));
  const hasPizza = dishCategories.includes(14);
  const hasOtherDish = dishCategories.some(
    (id) =>
      id !== undefined &&
      Number.isInteger(id) &&
      id > 0 &&
      ![5, 6, 7, 14].includes(id)
  );

  const needs =
    Array.isArray(needDops) || typeof needDops !== 'object' ? null : needDops;
  const rolls = list(needs?.rolls).map(getExtraItemId);
  const pizza = list(needs?.pizza).map(getExtraItemId);
  // Состав блюд определяет только предложение приборов. Уже выбранный прибор остаётся доступен.
  const usual = [...rolls, ...pizza];
  let utensilIds = usual;
  if (hasPizza !== hasOtherDish) utensilIds = hasPizza ? pizza : rolls;
  const offeredUtensils = new Set(utensilIds);
  const counts = new Map<number, number>();
  let hasItems = false;
  for (const item of cart) {
    const count = Number(item?.count);
    if (count > 0) hasItems = true;
    if (item?.disabled || !Number.isFinite(count) || count <= 0) continue;
    const id = getExtraItemId(item);
    counts.set(id, (counts.get(id) ?? 0) + count);
  }
  const order = new Set(hasItems ? [...usual, ...city.keys()] : usual);
  const dopListCart: (Omit<T, 'id' | 'item_id' | 'count' | 'one_price'> & {
    id: number;
    item_id: number;
    count: number;
    one_price: number;
  })[] = [];
  const extraIds = new Set<number>();
  for (const id of order) {
    const product = city.get(id);
    if (!product) continue;
    const count = counts.get(id) ?? 0;
    if (utensils.has(id) && !offeredUtensils.has(id) && count === 0) continue;
    dopListCart.push({
      ...product,
      id,
      item_id: id,
      count,
      one_price: Number(product.price),
    });
    extraIds.add(id);
  }

  // Промо-подарок остаётся самостоятельной строкой рядом с платными штуками того же ID.
  const itemsOffDops = [...cart, ...list(itemsWithPromo ?? [])].filter(
    (item) => {
      if (item?.cat_id === undefined && !categories.has(getExtraItemId(item)))
        return false;
      if (item.disabled) return true;
      const id = getExtraItemId(item);
      return (
        !extraIds.has(id) && (Number(item.cat_id) !== 7 || categories.has(id))
      );
    }
  );
  return { dopListCart, itemsOffDops };
}

export function getCartExtraGroups<T extends Product>(dopListCart: T[]) {
  const groups: { utensils: T[]; sauces: T[]; ids: Set<number> } = {
    utensils: [],
    sauces: [],
    ids: new Set(),
  };
  for (const item of list(dopListCart)) {
    const id = getExtraItemId(item);
    (utensils.has(id) ? groups.utensils : groups.sauces).push(item);
    groups.ids.add(id);
  }
  return groups;
}
