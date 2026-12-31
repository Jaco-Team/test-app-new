import type { Category, Id } from '@/site/entities/session/model/contracts';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useHomeStore } from '@/site/entities/session';
import { CategoryRow } from '@stories/widgets/home/ui/catalog-menu/CategoryRow';
import { FilterButton } from '@stories/widgets/home/ui/catalog-menu/CatalogFilters';

import useCheckCat from '../model/hooks';
import { useCategoryClickReady } from '@/site/shared/lib/useCategoryClickReady';
import { isEarlyCategoryClick } from '@/site/shared/lib/earlyCategoryClick';

import {
  categoryHref,
  isCityHomePath,
  isPlainCategoryClick,
} from '@/site/shared/lib/categoryNavigation';

export default function MenuCatMobile({ city }: { city: string }) {
  const router = useRouter();
  const categoryClickReady = useCategoryClickReady();
  const [
    category,
    cat_position,
    setActiveFilter,
    isOpenFilter,
    resetFilter,
    tag_filter,
    badge_filter,
  ] = useHomeStore((state) => [
    state.category,
    state.cat_position,
    state.setActiveFilter,
    state.isOpenFilter,
    state.resetFilter,
    state.tag_filter,
    state.badge_filter,
  ]);

  const selectedFilterCount = [tag_filter, badge_filter].reduce<number>(
    (count, value) =>
      count +
      (Array.isArray(value)
        ? new Set(value.filter((id) => id !== '' && id != null)).size
        : value !== '' && value != null
          ? 1
          : 0),
    0
  );

  const activeID = useCheckCat(category);
  const activeIdNum = Number(activeID?.id) || 0;
  const activeParentIdNum = Number(activeID?.parent_id) || 0;
  // Отображаем нажатие сразу. После прокрутки выбор снова задаёт видимый раздел.
  const [pressed, setPressed] = useState<{
    position: typeof activeID;
    parent: Category;
    subId: number | null;
  } | null>(null);
  const selection =
    pressed?.position === activeID && category.includes(pressed.parent)
      ? pressed
      : null;
  const hasParent = activeParentIdNum > 0 && activeParentIdNum !== activeIdNum;
  let menuParent = selection?.parent;
  if (!menuParent && hasParent) {
    menuParent = category.find((item) => Number(item.id) === activeParentIdNum);
  } else if (
    !menuParent &&
    categoryClickReady &&
    !activeIdNum &&
    !activeParentIdNum
  ) {
    menuParent = category.find((item) => item.cats?.length);
  }
  const routeCategorySlug =
    router.pathname === '/[city]/menu/[category]' &&
    typeof router.query?.category === 'string'
      ? router.query.category
      : '';
  const routeParentCategory = routeCategorySlug
    ? category.find(
        (item) =>
          item.link === routeCategorySlug ||
          (Array.isArray(item.cats) &&
            item.cats.some((sub) => sub.link === routeCategorySlug))
      )
    : null;
  const routeSubcategory = Array.isArray(routeParentCategory?.cats)
    ? routeParentCategory.cats.find((sub) => sub.link === routeCategorySlug)
    : null;
  const routeSubcategories = Array.isArray(routeParentCategory?.cats)
    ? routeParentCategory.cats
    : [];
  const visibleRouteSubcategory = routeSubcategories.find(
    (sub) => Number(sub.id) === activeIdNum
  );
  const resolvedActiveCatId = routeCategorySlug
    ? Number(routeParentCategory?.id) || null
    : Number(selection?.parent.id) || activeParentIdNum || activeIdNum || null;
  const resolvedActiveSubId = routeCategorySlug
    ? Number(
        routeSubcategory?.id ||
          visibleRouteSubcategory?.id ||
          (routeParentCategory?.link === routeCategorySlug
            ? routeSubcategories[0]?.id
            : null)
      ) || null
    : selection
      ? selection.subId
      : hasParent
        ? activeIdNum || null
        : null;
  const displayedSubcategories = routeCategorySlug
    ? routeSubcategories
    : (menuParent?.cats ?? []);

  if (city == '') return null;

  const chooseCat = (id: Id, scroll: string) => {
    resetFilter();
    setActiveFilter(false);

    const menuCatDop = document.querySelector('.menuCatDop');

    if (menuCatDop) {
      menuCatDop.scrollLeft = 0;
    }

    const selectedCat = category.find((cat) => Number(cat.id) === Number(id));
    const selectedSubs = Array.isArray(selectedCat?.cats)
      ? selectedCat.cats
      : [];

    if (selectedCat)
      setPressed({
        position: activeID,
        parent: selectedCat,
        subId: Number(selectedSubs[0]?.id) || null,
      });

    if (scroll) {
      const targetId = Number(selectedSubs[0]?.id) || Number(id);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => getScroll(targetId));
      });
    }
  };

  const chooseDopCat = (id: Id, scroll: string) => {
    if (menuParent)
      setPressed({
        position: activeID,
        parent: menuParent,
        subId: Number(id) || null,
      });

    if (scroll) {
      resetFilter();
      setActiveFilter(false);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => getScroll(id));
      });
    }
  };

  const getScroll = (id: Id, attempt = 0) => {
    if (!id) {
      return;
    }

    const header =
      document.querySelector('.headerMobile')?.getBoundingClientRect?.()
        .height || 0;
    const menuElement = document.querySelector('.menuCatMobile');
    const menu = menuElement?.getBoundingClientRect?.().height || 0;

    const target =
      document.getElementById('cat' + id) ||
      document.getElementsByName('cat' + id)?.[0];

    if (!target?.getBoundingClientRect) {
      return;
    }

    const desiredTop = header + menu;
    const currentTop = target.getBoundingClientRect().top;
    const delta = currentTop - desiredTop;

    if (Math.abs(delta) > 1) {
      window.scrollBy({
        top: delta,
        left: 0,
        behavior: 'auto',
      });
    }

    if (attempt < 4) {
      requestAnimationFrame(() => getScroll(id, attempt + 1));
    }
  };

  const handleCategoryClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    selectedCategory: Category,
    choose: typeof chooseCat
  ) => {
    if (isEarlyCategoryClick(event)) {
      resetFilter();
      setActiveFilter(false);
      return;
    }
    if (!isPlainCategoryClick(event)) return;

    if (isCityHomePath(window.location.pathname, city)) {
      event.preventDefault();
      if (selectedCategory.id != null) choose(selectedCategory.id, 'scroll');
      return;
    }

    resetFilter();
    setActiveFilter(false);
  };

  const row = (items: Category[], primary: boolean, active: number | null) => (
    <CategoryRow
      id={primary ? undefined : 'menuCatDop'}
      label={primary ? 'Меню' : 'Подкатегории'}
      current={String(active)}
      items={items.map((item) => ({
        id: String(item.id),
        label: (primary ? item.name : item.short_name || item.name) ?? '',
        wide: (item.name?.length ?? 0) > 8,
        item,
      }))}
      renderLink={({ item }, props) => (
        <Link
          key={item.id}
          {...props}
          href={categoryHref(city, item.link ?? '') || `/${city}/menu`}
          data-home-category={city}
          data-category-target={`cat${(primary && item.cats?.[0]?.id) || item.id}`}
          data-category-ready={categoryClickReady ? 'true' : undefined}
          id={(primary ? 'link_' : 'linkDOP_') + item.id}
          aria-current={routeCategorySlug === item.link ? 'page' : undefined}
          onClick={(event) =>
            handleCategoryClick(event, item, primary ? chooseCat : chooseDopCat)
          }
        />
      )}
    >
      {primary && (
        <FilterButton
          selected={selectedFilterCount}
          open={isOpenFilter}
          onClick={() => setActiveFilter(!isOpenFilter)}
        />
      )}
    </CategoryRow>
  );

  return (
    <nav
      id="homeCatalogMenu"
      className="menuCatMobile"
      aria-label="Категории меню"
      style={{ position: cat_position ? 'fixed' : 'sticky' }}
    >
      {row(category, true, resolvedActiveCatId)}
      {!!displayedSubcategories.length && (
        <div className="menuCatDopContainer">
          {row(displayedSubcategories, false, resolvedActiveSubId)}
        </div>
      )}
    </nav>
  );
}
