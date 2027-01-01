import { isCartProductAvailable, itemQuantityLimit } from './cartLimits';
import type { CatalogPayload } from '../api/models';

type Category = { link?: string; cats?: Category[] };
const CITY_LINKS = new Set(['samara', 'togliatti']);

export function isSupportedCity(
  value: unknown
): value is 'samara' | 'togliatti' {
  return typeof value === 'string' && CITY_LINKS.has(value);
}

// Страницы города отдают общий каталог вместе с правилами дополнений.
// Без них частичный ответ мог бы удалить уже выбранные товары и приборы.
export function hasCartCatalog<T extends Partial<CatalogPayload>>(
  data: T
): data is T & Required<CatalogPayload> {
  return (
    Array.isArray(data.all_items) &&
    data.all_items.some(isCartProductAvailable) &&
    Array.isArray(data.free_items) &&
    data.need_dop != null
  );
}

export function reconcileCartItems<
  T extends { id?: string | number; price?: number | null },
  U extends {
    item_id?: string | number;
    id?: string | number;
    count?: number | string;
  },
>(items: U[], catalog: T[]) {
  const products = new Map(
    (Array.isArray(catalog) ? catalog : [])
      .filter((product) => product?.id != null)
      .map((product) => [Number(product.id), product])
  );
  type Row = T & {
    item_id: number | string;
    count: number;
    one_price: number;
    all_price: number;
  };
  const rows = new Map<number, Row>();
  const removed: U[] = [];
  let adjusted = false;

  for (const item of Array.isArray(items) ? items : []) {
    const rawId = item?.item_id ?? item?.id;
    const id = Number(rawId);
    const product = products.get(id);
    const count = Number(item?.count);
    if (
      (typeof rawId !== 'number' && typeof rawId !== 'string') ||
      (typeof item?.count !== 'number' && typeof item?.count !== 'string') ||
      !product ||
      !isCartProductAvailable(product) ||
      !Number.isSafeInteger(count) ||
      count < 1
    ) {
      removed.push(item);
      continue;
    }

    const price = Number(product.price);
    const requested = (rows.get(id)?.count ?? 0) + count;
    const quantity = Math.min(requested, itemQuantityLimit(id));
    adjusted ||= quantity !== requested;
    rows.set(id, {
      ...product,
      item_id: product.id ?? id,
      count: quantity,
      one_price: price,
      all_price: price * quantity,
    });
  }

  const kept = [...rows.values()];
  return {
    items: kept,
    removed,
    adjusted,
    itemsCount: kept.reduce((sum, item) => sum + item.count, 0),
    total: kept.reduce((sum, item) => sum + item.all_price, 0),
  };
}

export function buildCityDestination(
  asPath: string,
  targetCity: string,
  catalog: { cats?: Category[]; all_items?: { link?: string }[] }
) {
  const url = new URL(asPath || '/', 'https://jacofood.ru');
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length && isSupportedCity(parts[0])) {
    parts[0] = targetCity;
  } else {
    parts.unshift(targetCity);
  }

  const categories = Array.isArray(catalog?.cats) ? catalog.cats : [];
  const hasCategory = (items: Category[], link: string): boolean =>
    items.some(
      (item) =>
        item?.link === link ||
        (Array.isArray(item?.cats) && hasCategory(item.cats, link))
    );
  const categoryLinks = [
    ...(parts[1] === 'menu' && parts[2] ? [parts[2]] : []),
    ...url.searchParams.getAll('category'),
  ];
  const itemLink = url.searchParams.get('item');
  const hasItem =
    !itemLink ||
    (catalog?.all_items || []).some((item) => item?.link === itemLink);

  if (
    categoryLinks.some((link) => !hasCategory(categories, link)) ||
    !hasItem
  ) {
    url.pathname = `/${targetCity}/menu`;
    url.searchParams.delete('item');
    url.searchParams.delete('category');
  } else {
    url.pathname = `/${parts.join('/')}`;
  }

  return `${url.pathname}${url.search}${url.hash}`;
}
