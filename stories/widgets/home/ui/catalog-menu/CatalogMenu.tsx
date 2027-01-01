import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { CategoryRow } from '@/storefront/widgets/home/ui/catalog-menu/CategoryRow';
import {
  CatalogFilters,
  FilterButton,
} from '@/storefront/widgets/home/ui/catalog-menu/CatalogFilters';
export { FilterButton } from '@/storefront/widgets/home/ui/catalog-menu/CatalogFilters';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import './CatalogMenu.scss';

interface Category {
  id: string;
  label: string;
  wide: boolean;
  parent: string;
  parentId: string;
  target: string;
}

interface CatalogMenuProps<T extends number | string> {
  categories: Category[];
  routeCategory?: string;
  onCategory?: (id: string) => void;
  filters: { id: T; name: string }[];
  value?: T;
  onChange: (value?: T) => void;
}

export function CatalogMenu<T extends number | string>({
  categories,
  filters,
  value,
  onChange,
  routeCategory,
  onCategory,
}: CatalogMenuProps<T>) {
  const mobile = useHomeMobileLayout();
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string>();
  const [open, setOpen] = useState(false);
  const route = categories.find(
    (item) => item.id === routeCategory || item.parentId === routeCategory
  );
  const current =
    categories.find(
      (item) => item.id === active && (!route || route.parent === item.parent)
    ) ??
    route ??
    categories[0];
  const parents = Array.from(new Set(categories.map((item) => item.parent)));
  const primary = parents.map((parent) => {
    const first = categories.find((item) => item.parent === parent)!;
    return { ...first, label: parent, id: parent };
  });
  const children = categories.filter((item) => item.parent === current?.parent);
  const selected = filters.find((filter) => filter.id === value);

  useEffect(() => {
    const menu = nav.current;
    if (!menu || !mobile) return;
    const sections = categories.map(({ id, target }) => ({
      id,
      node: document.getElementById(target),
    }));
    let frame = 0;
    const update = () => {
      frame = 0;
      // На сайте панель остаётся под шапкой и при прокрутке до подвала.
      const start =
        menu.previousElementSibling?.getBoundingClientRect().bottom ??
        menu.parentElement?.getBoundingClientRect().top ??
        0;
      const pinned = start <= parseFloat(getComputedStyle(menu).top);
      if (pinned !== menu.classList.contains('menuCatMobile--fixed')) {
        menu.classList.toggle('menuCatMobile--fixed', pinned);
      }
      if (route && routeCategory === route.id) return;
      const first = sections[0]?.node;
      const inset = first
        ? parseFloat(getComputedStyle(first).scrollMarginTop)
        : 0;
      const marker = Math.max(menu.offsetHeight, inset) + 12;
      const passed = sections.filter(
        ({ node }) => node && node.getBoundingClientRect().top <= marker
      );
      setActive(passed.at(-1)?.id);
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [categories, mobile, route, routeCategory]);

  function choose(category: Category) {
    if (onCategory) {
      onCategory(
        category.id === category.parent ? category.parentId : category.id
      );
      return;
    }
    const section = document.getElementById(category.target);
    if (!section) return;
    // У пиццы нет подкатегорий. До прокрутки нужно учесть новую высоту меню.
    flushSync(() => setActive(section.dataset.categoryId));
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  }

  function apply(next?: T) {
    setOpen(false);
    onChange(next);
    if (open) nav.current?.scrollIntoView({ block: 'start' });
  }

  const tags = (
    <CatalogFilters
      filters={filters}
      value={value}
      mobile={mobile}
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      onChange={apply}
      drawerClassName="story-catalog-filter"
    />
  );

  if (!mobile) return tags;

  return (
    <nav ref={nav} className="menuCatMobile" aria-label="Категории меню">
      <CategoryRow
        items={primary}
        current={route || active ? current?.parent : undefined}
        onChoose={choose}
        label="Меню"
      >
        {!!filters.length && (
          <FilterButton
            selected={!!selected}
            open={open}
            onClick={() => setOpen(true)}
          />
        )}
      </CategoryRow>
      {children.length > 1 && (
        <div className="menuCatDopContainer">
          <CategoryRow
            items={children}
            current={route ? current.id : active}
            onChoose={choose}
            label="Подкатегории"
          />
        </div>
      )}
      {tags}
    </nav>
  );
}
