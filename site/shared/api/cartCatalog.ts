import type { CatalogPayload, CatalogProduct, Extras, Id } from './models';
import { record } from './quote.ts';

// Порядок полей согласован с Page::getPageInfo. В HTML нет второй копии
// тех же строк с повторяющимися именами полей.
type Item = [
  id: Id,
  name: string,
  image: string | null,
  price: Id,
  type: Id | null,
  category: Id | null,
  link: string | null,
  isNew: Id | null,
  isHit: Id | null,
  isUpdated: Id | null,
  tags: Id[],
];

export interface CompactCatalog {
  version: string;
  items: Item[];
  limits: [item: Id, extra: Id, count: Id][];
  extras: Extras;
}

function integer(value: unknown) {
  return (
    (typeof value === 'number' ||
      (typeof value === 'string' && /^-?\d+$/.test(value))) &&
    Number.isSafeInteger(Number(value))
  );
}

function id(value: unknown) {
  return integer(value) && Number(value) > 0;
}

function price(value: unknown) {
  return (
    (typeof value === 'number' ||
      (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value))) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

export function catalogProduct(row: unknown): row is CatalogProduct {
  return (
    record(row) &&
    id(row.id) &&
    price(row.price) &&
    typeof row.name === 'string' &&
    row.name.trim() !== ''
  );
}

function validItem(row: unknown) {
  if (!Array.isArray(row) || row.length !== 11) return false;
  const [
    key,
    name,
    image,
    amount,
    type,
    category,
    link,
    isNew,
    isHit,
    updated,
    tags,
  ] = row;
  return (
    id(key) &&
    typeof name === 'string' &&
    Boolean(name.trim()) &&
    price(amount) &&
    (image === null || typeof image === 'string') &&
    (link === null || typeof link === 'string') &&
    [type, category, isNew, isHit, updated].every(
      (field) => field === null || integer(field)
    ) &&
    Array.isArray(tags) &&
    tags.every(id)
  );
}

function validExtras(group: unknown, requirePrice = true) {
  return (
    Array.isArray(group) &&
    group.every(
      (row) =>
        record(row) &&
        id(row.id) &&
        ((!requirePrice && row.price === undefined) || price(row.price))
    )
  );
}

function validLimit(item: unknown, extra: unknown, count: unknown) {
  return id(item) && id(extra) && integer(count) && Number(count) >= -1;
}

function validFullExtras(value: unknown) {
  if (Array.isArray(value)) return validExtras(value, false);
  return (
    record(value) &&
    Object.values(value).every((group) => validExtras(group, false))
  );
}

// Пока обновляются экземпляры API, старый сервер может вернуть полный каталог.
// Числа из SQL приводим к тому же виду, что и при разворачивании компактного.
export function readFullCartCatalog(
  body: Record<string, unknown>,
  allowEmpty: boolean
) {
  const { all_items, free_items, need_dop } = body;
  if (
    !Array.isArray(all_items) ||
    (!allowEmpty && !all_items.length) ||
    !all_items.every(catalogProduct) ||
    !Array.isArray(free_items) ||
    !free_items.every(record) ||
    !free_items.every((row) =>
      validLimit(row.item_id, row.dop_item_id, row.max_count)
    ) ||
    !validFullExtras(need_dop)
  )
    return null;

  return {
    ...body,
    all_items: all_items.map((row) =>
      typeof row.price === 'number' ? row : { ...row, price: Number(row.price) }
    ),
    free_items: free_items.map((row) =>
      typeof row.max_count === 'number'
        ? row
        : { ...row, max_count: Number(row.max_count) }
    ),
  };
}

export function validCompactCatalog(value: unknown): value is CompactCatalog {
  if (
    !record(value) ||
    typeof value.version !== 'string' ||
    !/^[0-9a-f]{64}$/.test(value.version)
  )
    return false;
  const { items, limits, extras } = value;
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every(validItem) &&
    Array.isArray(limits) &&
    limits.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 3 &&
        validLimit(row[0], row[1], row[2])
    ) &&
    record(extras) &&
    validExtras(extras.rolls) &&
    validExtras(extras.pizza)
  );
}

export function expandCartCatalog(
  compact: CompactCatalog
): Required<CatalogPayload> {
  return {
    all_items: compact.items.map(
      ([
        id,
        name,
        image,
        amount,
        type,
        category,
        link,
        isNew,
        isHit,
        updated,
        tags,
      ]) => ({
        id,
        name,
        img_app: image ?? undefined,
        price: Number(amount),
        type: type ?? undefined,
        cat_id: category ?? undefined,
        link: link ?? undefined,
        is_new: isNew ?? undefined,
        is_hit: isHit ?? undefined,
        is_updated: updated ?? undefined,
        tags,
      })
    ),
    free_items: compact.limits.map(([item_id, dop_item_id, count]) => ({
      item_id,
      dop_item_id,
      max_count: Number(count),
    })),
    need_dop: compact.extras,
  };
}
