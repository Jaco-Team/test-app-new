import { scrollToCatalogResults } from '../model/scrollToCatalogResults';
import type { Category } from '@/site/entities/session/types';
import { useMemo, useEffect } from 'react';
import {
  useHomeStore,
  useHeaderStoreNew,
  useCartStore,
} from '@/site/entities/session';
import { hasActiveHomeCatalogFilter } from '@/storefront/shared/lib/homeCatalogFilter';
import { availableFilters } from '@/storefront/pages/home/model/catalog';
import { CatalogFilters } from '@/storefront/widgets/home/ui/catalog-menu/CatalogFilters';
import { roboto } from '@/storefront/shared/ui/Font';

const badgeIds: Record<string, number> = { new: 2, hit: 1 };

interface FilterProps {
  groups: Category[];
  mobile: boolean;
  criteria: Parameters<typeof hasActiveHomeCatalogFilter>[0];
}

export default function Filter({ groups, mobile, criteria }: FilterProps) {
  const { tag_filter, badge_filter } = criteria ?? {};
  const [
    filterActive,
    isOpenFilter,
    resetFilter,
    filterItems,
    allTags,
    filterItemsBadge,
    setActiveFilter,
  ] = useHomeStore((state) => [
    state.filterActive,
    state.isOpenFilter,
    state.resetFilter,
    state.filterItems,
    state.all_tags,
    state.filterItemsBadge,
    state.setActiveFilter,
  ]);
  const activePage = useHeaderStoreNew((state) => state.activePage);
  const allItems = useCartStore((state) => state.allItems);

  const filters = useMemo(() => {
    const tags = (allTags ?? []).map(({ id, name }) => ({
      id: Number(id),
      name: name ?? '',
    }));
    // Выбор в панели не должен сужать список доступных фильтров категории.
    if (activePage === 'category') {
      const options = availableFilters(
        groups.flatMap((group) => group.items ?? []),
        tags
      );
      if (options.some((tag) => typeof tag.id === 'number')) return options;
    }
    return availableFilters(allItems ?? [], tags, true);
  }, [activePage, allItems, allTags, groups]);

  useEffect(() => {
    if (activePage !== 'home' || !mobile) setActiveFilter(false);
  }, [activePage, mobile, setActiveFilter]);

  if (activePage !== 'category' && activePage !== 'home') return null;

  const value =
    Object.keys(badgeIds).find(
      (key) => badgeIds[key] === Number(badge_filter)
    ) ?? (tag_filter !== '' ? Number(tag_filter) : undefined);
  const close = () => setActiveFilter(false);
  return (
    <CatalogFilters
      id="homeCatalogMenu"
      mobile={mobile}
      open={isOpenFilter && filterActive}
      onOpen={() => setActiveFilter(true)}
      onClose={close}
      drawerClassName={roboto.variable}
      filters={filters}
      value={value}
      showClear={hasActiveHomeCatalogFilter(criteria)}
      onChange={(next) => {
        const id = next ?? value;
        if (id == null) return;
        if (badgeIds[id]) filterItemsBadge(badgeIds[id]);
        else filterItems(id);
        if (mobile) close();
        scrollToCatalogResults();
      }}
      onReset={() => {
        resetFilter();
        if (mobile) close();
        scrollToCatalogResults();
      }}
    />
  );
}
