import {
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { flushSync } from 'react-dom';
import { BannerList } from '@stories/widgets/home/ui/banner-list/BannerList';
import { CatalogMenu } from '@stories/widgets/home/ui/catalog-menu/CatalogMenu';
import { BoxItemHome } from '@stories/widgets/home/ui/product-grid/BoxItemHome';
import type { StoreActions } from '@stories/pages/home/ui/StoreLayout';
import type { Banner } from '@/storefront/widgets/home/ui/banner-list/model/types';
import {
  CatalogFrame,
  CatalogFeedback,
} from '@/storefront/pages/home/ui/CatalogFrame';
import {
  availableFilters,
  filterCatalog,
  type CatalogGroup,
  type CatalogTag,
  type Filter,
} from '@/storefront/pages/home/model/catalog';

import './HomePage.scss';

export interface CatalogHandle {
  showCategory: (id: string) => void;
  showMenu: () => void;
}

export interface HomeCatalogProps {
  as?: 'main' | 'div';
  page?: { page_h?: string; content?: string };
  groups?: CatalogGroup[];
  tags?: CatalogTag[];
  banners?: Banner[];
  showHeadings?: boolean;
  status?: 'ready' | 'loading' | 'error';
  onRetry?: () => void;
  allergensUrl?: string;
  catalogRef?: Ref<CatalogHandle>;
  navigationGroups?: CatalogGroup[];
  routeCategory?: string;
  novinki?: boolean;
  initialFilter?: Filter;
  onCategory?: (id: string) => void;
}

const parentNames: Record<string, string> = {
  '1': 'Роллы',
  '14': 'Пицца',
  '5': 'Блюда',
};

export function HomeCatalog({
  page,
  groups = [],
  tags = [],
  banners = [],
  showHeadings = true,
  status = 'ready',
  onRetry,
  catalogRef,
  navigationGroups,
  routeCategory,
  onCategory,
  city,
  cart,
  changeQuantity,
  applyPromo,
  allergensUrl,
  novinki,
  initialFilter,
  as: Root = 'main',
}: HomeCatalogProps &
  Pick<StoreActions, 'city' | 'cart' | 'changeQuantity' | 'applyPromo'>) {
  const prefix = useId();
  const menu = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Filter | undefined>(() =>
    novinki
      ? (tags.find((tag) => /новин/i.test(tag.name))?.id ?? 'new')
      : initialFilter
  );
  useEffect(() => {
    if (!novinki || status !== 'ready') return;
    const frame = requestAnimationFrame(() =>
      menu.current?.scrollIntoView({ block: 'start' })
    );
    return () => cancelAnimationFrame(frame);
  }, [novinki, status]);
  const { catalog, counts } = cart;
  const items = useMemo(
    () => groups.flatMap((group) => group.items ?? []),
    [groups]
  );
  const relations = { catalog, allergensUrl };
  const filters = useMemo(() => {
    const options = availableFilters(items, tags);
    // Как в filter.js, при отсутствии тегов категории показываем фильтры всего меню.
    return routeCategory &&
      (!options.some((tag) => typeof tag.id === 'number') ||
        (filter !== undefined && !options.some((tag) => tag.id === filter)))
      ? availableFilters(catalog, tags)
      : options;
  }, [items, tags, catalog, routeCategory, filter]);
  const visible = useMemo(
    () => filterCatalog(groups, filter),
    [groups, filter]
  );
  const navigation = navigationGroups ?? visible;
  const categories = useMemo(
    () =>
      navigation
        .map((group) => ({
          id: group.id,
          label: group.short_name?.trim() || group.name || '',
          wide: (group.name?.length ?? 0) > 8,
          parentId: group.main_id,
          parent: parentNames[group.main_id] || group.name || '',
          target: `${prefix}-category-${group.id}`,
        }))
        .filter((category) => category.label && category.parent),
    [navigation, prefix]
  );

  function goToCategory(id: string) {
    if (!visible.some((group) => group.id === id))
      flushSync(() => setFilter(undefined));
    const section = document.getElementById(prefix + '-category-' + id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'start' });
  }

  useImperativeHandle(catalogRef, () => ({
    showCategory: goToCategory,
    showMenu: () => menu.current?.scrollIntoView(),
  }));
  const ready = status === 'ready';

  return (
    <CatalogFrame
      as={Root}
      page={page}
      menuRef={menu}
      banner={
        <BannerList
          {...relations}
          counts={counts}
          onQuantityChange={changeQuantity}
          onApplyPromo={applyPromo}
          bannerList={banners.filter(
            (banner) => !banner.city || banner.city === city
          )}
        />
      }
    >
      {ready && (!!categories.length || filter !== undefined) && (
        <CatalogMenu<Filter>
          categories={categories}
          routeCategory={routeCategory}
          onCategory={onCategory}
          filters={filters}
          value={filter}
          onChange={setFilter}
        />
      )}
      {!ready || !visible.length ? (
        <CatalogFeedback
          status={ready ? 'empty' : status}
          filtered={filter !== undefined}
          onRetry={onRetry}
        />
      ) : (
        visible.map((group) => (
          <section
            key={group.id}
            id={`${prefix}-category-${group.id}`}
            tabIndex={-1}
            data-category-id={group.id}
            className="store-home__section"
          >
            <BoxItemHome
              {...relations}
              title={showHeadings ? group.name : undefined}
              cards={group.items}
              counts={counts}
              onQuantityChange={changeQuantity}
            />
          </section>
        ))
      )}
    </CatalogFrame>
  );
}
