const utensils = new Set([17, 237]);
const serviceItemId = 351;
const list = (value) => Array.isArray(value) ? value : [];

export function getExtraItemId(item) {
  return Number(item?.item_id ?? item?.id);
}

export function getExtraCount(items, itemId) {
  return list(items).reduce((total, item) => {
    const count = Number(item?.count);
    return !item?.disabled && getExtraItemId(item) === itemId && Number.isFinite(count) && count > 0
      ? total + count
      : total;
  }, 0);
}

// В all_items API принудительно включает служебный товар 351 и скрытые палочки 17.
export function getCityExtras(allItems) {
  return list(allItems).filter((item) => {
    const id = getExtraItemId(item);
    const price = item?.price;
    return Number.isInteger(id) && id > 0 && id !== serviceItemId &&
      (Number(item.cat_id) === 7 || utensils.has(id)) &&
      Number(item.is_show ?? 1) === 1 && (id === 17 || Number(item.show_site ?? 1) === 1) &&
      price != null && String(price).trim() !== '' && Number.isFinite(Number(price)) &&
      (Number(price) > 0 || (Number(price) === 0 && (utensils.has(id) || [3, 4].includes(Number(item.type)))));
  });
}

export function getCartDisplayRows({ cityExtras, needDops, items, itemsWithPromo, allItems }) {
  const cart = list(items);
  const city = new Map(list(cityExtras).map((item) => [getExtraItemId(item), item]));
  const categories = new Map(list(allItems).map((item) => [getExtraItemId(item), Number(item?.cat_id)]));
  const dishCategories = cart
    .filter((item) => !item?.disabled && Number(item?.count) > 0)
    .map((item) => categories.get(getExtraItemId(item)));
  const hasPizza = dishCategories.includes(14);
  const hasOtherDish = dishCategories.some((id) => Number.isInteger(id) && id > 0 && ![5, 6, 7, 14].includes(id));

  const rolls = list(needDops?.rolls).map(getExtraItemId);
  const pizza = list(needDops?.pizza).map(getExtraItemId);
  // Состав блюд определяет только предложение приборов. Уже выбранный прибор остаётся доступен.
  const usual = [...rolls, ...pizza];
  let utensilIds = usual;
  if (hasPizza !== hasOtherDish) utensilIds = hasPizza ? pizza : rolls;
  const offeredUtensils = new Set(utensilIds);
  const hasItems = cart.some((item) => Number(item?.count) > 0);
  const order = new Set(hasItems ? [...usual, ...city.keys()] : usual);
  const dopListCart = [];
  const extraIds = new Set();
  for (const id of order) {
    const product = city.get(id);
    if (!product) continue;
    const count = getExtraCount(cart, id);
    if (utensils.has(id) && !offeredUtensils.has(id) && count === 0) continue;
    dopListCart.push({ ...product, id, item_id: id, count, one_price: Number(product.price) });
    extraIds.add(id);
  }

  // Промо-подарок остаётся самостоятельной строкой рядом с платными штуками того же ID.
  const itemsOffDops = [...cart, ...list(itemsWithPromo)].filter((item) => {
    if (item?.cat_id === undefined) return false;
    if (item.disabled) return true;
    const id = getExtraItemId(item);
    return !extraIds.has(id) && (Number(item.cat_id) !== 7 || categories.has(id));
  });
  return { dopListCart, itemsOffDops };
}

export function getCartExtraGroups(dopListCart) {
  const groups = { utensils: [], sauces: [], ids: new Set() };
  for (const item of list(dopListCart)) {
    const id = getExtraItemId(item);
    (utensils.has(id) ? groups.utensils : groups.sauces).push(item);
    groups.ids.add(id);
  }
  return groups;
}
