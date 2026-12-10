import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useHomeStore } from '@/components/store.js';
import Box from '@mui/material/Box';

import { FunnelOutline } from '@/ui/Icons.js';

import useCheckCat from '../hooks';
import { useCategoryClickReady } from '@/utils/useCategoryClickReady';
import { isEarlyCategoryClick } from '@/utils/earlyCategoryClick';

import {
  categoryHref,
  isCityHomePath,
  isPlainCategoryClick,
} from '@/utils/categoryNavigation';

export default function MenuCatMobile({ city }) {
  const router = useRouter();
  const categoryClickReady = useCategoryClickReady();
  const [
    category,
    cat_position,
    setActiveFilter,
    isOpenFilter,
    resetFilter,
    tag_filter,
    text_filter,
    badge_filter,
  ] = useHomeStore((state) => [
    state.category,
    state.cat_position,
    state.setActiveFilter,
    state.isOpenFilter,
    state.resetFilter,
    state.tag_filter,
    state.text_filter,
    state.badge_filter,
  ]);

  const [catDopMenu, setCatDopMenu] = useState([]);
  const [pressedCatId, setPressedCatId] = useState(null);
  const [pressedSubId, setPressedSubId] = useState(null);

  const selectedFilterCount = [tag_filter, badge_filter].reduce(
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
    : pressedCatId;
  const resolvedActiveSubId = routeCategorySlug
    ? Number(
        routeSubcategory?.id ||
          visibleRouteSubcategory?.id ||
          (routeParentCategory?.link === routeCategorySlug
            ? routeSubcategories[0]?.id
            : null)
      ) || null
    : pressedSubId;
  const displayedSubcategories = routeCategorySlug
    ? routeSubcategories
    : catDopMenu;

  useEffect(() => {
    if (!activeIdNum && !activeParentIdNum) {
      const top =
        typeof window !== 'undefined'
          ? window.scrollY || document.documentElement.scrollTop || 0
          : 0;

      if (top <= 5) {
        setPressedCatId(null);
        setPressedSubId(null);

        const firstCatWithSubs = (category || []).find(
          (item) => Array.isArray(item?.cats) && item.cats.length > 0
        );
        setCatDopMenu(firstCatWithSubs?.cats || []);
      }

      return;
    }

    if (activeParentIdNum > 0 && activeParentIdNum !== activeIdNum) {
      setPressedCatId(activeParentIdNum);
      setPressedSubId(activeIdNum || null);
      return;
    }

    if (activeIdNum > 0) {
      setPressedCatId(activeIdNum);
      setPressedSubId(null);
    }
  }, [activeIdNum, activeParentIdNum, category]);

  useEffect(() => {
    if (!Number(activeID?.id) && !Number(activeID?.parent_id)) {
      return;
    }

    if (parseInt(activeID.id) !== parseInt(activeID.parent_id)) {
      let chooseItem = category.find(
        (item) => parseInt(item.id) == parseInt(activeID.parent_id)
      );

      if (chooseItem) {
        setCatDopMenu(chooseItem.cats);
      } else {
        setCatDopMenu([]);
      }
    } else {
      setCatDopMenu([]);
    }
  }, [activeID, category]);

  useEffect(() => {
    if (!resolvedActiveSubId) {
      return;
    }

    const scrollContainer = document.querySelector('#menuCatDop');
    const activeNode = document.querySelector(
      '#linkDOP_' + resolvedActiveSubId
    );

    if (scrollContainer && activeNode?.getBoundingClientRect) {
      const data = activeNode.getBoundingClientRect();

      scrollContainer.scroll({
        left: data['x'] + data['width'] - 150,
        behavior: 'smooth',
      });
    }
  }, [resolvedActiveSubId, displayedSubcategories.length]);

  if (city == '') return null;

  const chooseCat = (id, scroll) => {
    setPressedCatId(Number(id) || null);

    resetFilter();
    setActiveFilter(false);

    const menuCatDop = document.querySelector('.menuCatDop');

    if (menuCatDop) {
      menuCatDop.scrollLeft = 0;
    }

    const selectedCat = category.find(
      (cat) => parseInt(cat.id) == parseInt(id)
    );
    const selectedSubs = Array.isArray(selectedCat?.cats)
      ? selectedCat.cats
      : [];

    if (selectedSubs.length > 0) {
      setCatDopMenu(selectedSubs);
      setPressedSubId(Number(selectedSubs[0]?.id) || null);
    } else {
      setCatDopMenu([]);
      setPressedSubId(null);
    }

    if (scroll) {
      const targetId = Number(selectedSubs[0]?.id) || Number(id);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => getScroll(targetId));
      });
    }
  };

  const chooseDopCat = (id, scroll) => {
    setPressedSubId(Number(id) || null);

    const selectedSub = category
      .flatMap((cat) => (Array.isArray(cat?.cats) ? cat.cats : []))
      .find((cat) => parseInt(cat.id) == parseInt(id));

    if (selectedSub?.parent_id) {
      setPressedCatId(Number(selectedSub.parent_id) || null);
    }

    if (scroll) {
      resetFilter();
      setActiveFilter(false);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => getScroll(id));
      });
    }
  };

  const getScroll = (id, attempt = 0) => {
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

  const handleCategoryClick = (event, selectedCategory, choose) => {
    if (isEarlyCategoryClick(event)) {
      resetFilter();
      setActiveFilter(false);
      return;
    }
    if (!isPlainCategoryClick(event)) return;

    if (isCityHomePath(window.location.pathname, city)) {
      event.preventDefault();
      choose(selectedCategory.id, 'scroll');
      return;
    }

    resetFilter();
    setActiveFilter(false);
  };

  return (
    <Box
      id="homeCatalogMenu"
      sx={{ display: { xs: 'flex', md: 'flex', lg: 'none' } }}
      className="menuCatMobile"
      style={{ position: cat_position ? 'fixed' : 'sticky' }}
    >
      <div
        className="menuCat"
        style={{
          marginBottom:
            displayedSubcategories.length == 0
              ? '1.7094017094017vw'
              : '2.5641025641026vw',
        }}
      >
        {category.map((item) => (
          <Link
            key={item.id}
            href={categoryHref(city, item.link) || `/${city}/menu`}
            data-home-category={city}
            data-category-target={`cat${item.cats?.[0]?.id || item.id}`}
            data-category-ready={categoryClickReady ? 'true' : undefined}
            className={
              resolvedActiveCatId === Number(item.id) ? 'Cat active' : 'Cat'
            }
            id={'link_' + item.id}
            aria-current={routeCategorySlug === item.link ? 'page' : undefined}
            onClick={(event) => handleCategoryClick(event, item, chooseCat)}
          >
            <span>{item.name}</span>
          </Link>
        ))}
        <button
          type="button"
          className={isOpenFilter ? 'filterSVG activeFilter' : 'filterSVG'}
          aria-label={
            selectedFilterCount
              ? `Фильтры: выбрано ${selectedFilterCount}`
              : 'Фильтры'
          }
          aria-expanded={isOpenFilter}
          onClick={() => setActiveFilter(!isOpenFilter)}
        >
          <FunnelOutline />
          {selectedFilterCount > 0 && (
            <span className="filterCount">
              <span>{selectedFilterCount}</span>
            </span>
          )}
        </button>
      </div>
      {displayedSubcategories.length == 0 ? (
        false
      ) : (
        <div className="menuCatDopContainer">
          <div className="menuCatDop" id="menuCatDop">
            {displayedSubcategories.map((cat, key, arr) => (
              <Link
                key={cat.id}
                href={categoryHref(city, cat.link) || `/${city}/menu`}
                data-home-category={city}
                data-category-target={`cat${cat.id}`}
                data-category-ready={categoryClickReady ? 'true' : undefined}
                className={
                  resolvedActiveSubId === Number(cat.id)
                    ? 'CatDop active'
                    : 'CatDop'
                }
                style={{
                  minWidth:
                    cat.name.length > 8
                      ? '27.350427350427vw'
                      : '21.367521367521vw',
                  marginLeft:
                    key === 0 ? '3.4188034188vw' : '1.7094017094017vw',
                  marginRight:
                    cat === arr[arr.length - 1] ? '3.4188034188vw' : 0,
                }}
                id={'linkDOP_' + cat.id}
                aria-current={
                  routeCategorySlug === cat.link ? 'page' : undefined
                }
                onClick={(event) =>
                  handleCategoryClick(event, cat, chooseDopCat)
                }
              >
                <span>{cat.short_name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* <div className="blockShadowMenuCatMobile" style={{ position: 'sticky', top: catDopMenu.length != 0 ? '43.735042735043vw' : '31.5786vw' }} />  */}
    </Box>
  );
}
