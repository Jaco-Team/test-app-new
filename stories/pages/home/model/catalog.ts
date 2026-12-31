import { isHomeCatalogItemVisible } from '@/site/shared/lib/homeCatalogFilter';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';

export interface CatalogGroup {
  id: string;
  name?: string;
  main_name?: string;
  main_id: string;
  short_name?: string;
  items?: ProductItem[];
}

export interface CatalogTag {
  id: number;
  name: string;
}

export type Filter = 'hit' | 'new' | number;

export function filterCatalog(groups: CatalogGroup[], filter?: Filter) {
  const criteria = {
    badge_filter: filter === 'new' ? '2' : filter === 'hit' ? '1' : '',
    tag_filter: typeof filter === 'number' ? String(filter) : '',
  };
  return groups.flatMap(({ items = [], ...group }) => {
    const visible = items.filter((product) =>
      isHomeCatalogItemVisible(product, criteria)
    );
    const name = group.name?.trim() || group.main_name?.trim();
    return visible.length ? [{ ...group, name, items: visible }] : [];
  });
}

interface FilterItem {
  tags?: (number | string)[];
  is_new?: string | number;
  is_hit?: string | number;
}

export function availableFilters(
  items: FilterItem[],
  tags: CatalogTag[],
  fullMenu = false
) {
  const available = fullMenu
    ? null
    : new Set(
        items.flatMap((item) =>
          Array.isArray(item.tags) ? item.tags.map(Number) : []
        )
      );
  const options: { id: Filter; name: string }[] = [];
  if (fullMenu || items.some((item) => Number(item.is_new) === 1))
    options.push({ id: 'new', name: 'Новинка' });
  if (items.some((item) => Number(item.is_hit) === 1))
    options.push({ id: 'hit', name: 'Хит' });
  return [
    ...options,
    ...tags.filter(({ id }) => !available || available.has(id)),
  ];
}
