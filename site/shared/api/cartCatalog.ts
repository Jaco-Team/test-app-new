import type { CatalogPayload, Extras, Id } from './models';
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

export function validCompactCatalog(value: unknown): value is CompactCatalog {
  if (
    !record(value) ||
    typeof value.version !== 'string' ||
    !/^[0-9a-f]{64}$/.test(value.version)
  )
    return false;
  const { items, limits, extras } = value;
  const validExtras = (group: unknown) =>
    Array.isArray(group) &&
    group.every((row) => record(row) && id(row.id) && price(row.price));
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every(validItem) &&
    Array.isArray(limits) &&
    limits.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 3 &&
        id(row[0]) &&
        id(row[1]) &&
        integer(row[2]) &&
        Number(row[2]) >= -1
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
