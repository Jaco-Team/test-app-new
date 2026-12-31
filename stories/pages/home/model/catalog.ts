import { isHomeCatalogItemVisible } from '@/utils/homeCatalogFilter';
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
    const visible = items.filter((product) => isHomeCatalogItemVisible(product, criteria));
    const name = group.name?.trim() || group.main_name?.trim();
    return visible.length ? [{ ...group, name, items: visible }] : [];
  });
}

export function availableFilters(items: ProductItem[], tags: CatalogTag[]) {
  const available = new Set(items.flatMap((item) => item.tags ?? []));
  const options: { id: Filter; name: string }[] = [];
  if (items.some((item) => item.is_new === '1')) options.push({ id: 'new', name: 'Новинка' });
  if (items.some((item) => item.is_hit === '1')) options.push({ id: 'hit', name: 'Хит' });
  return [...options, ...tags.filter(({ id }) => available.has(id))];
}
