import type {
  Category,
  Id,
  Product,
  Tag,
} from '@/site/entities/session/model/contracts';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { CatalogFeedback } from '@stories/pages/home/ui/CatalogFrame';
import { CatalogGrid } from '@stories/entities/product/ui/product-card/CatalogGrid';

import {
  useHomeStore,
  useCartStore,
  useCitiesStore,
} from '@/site/entities/session';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';

import CatalogItem from '@/site/widgets/product/ui/CatalogItem';
import Filter from './filter';

import { scroller } from 'react-scroll';

import { useRouter } from 'next/router';
import {
  getLocalStorageItem,
  removeLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import {
  hasActiveHomeCatalogFilter,
  isHomeCatalogItemVisible,
} from '@/site/shared/lib/homeCatalogFilter';
import { getExtraItemId } from '@/site/shared/lib/cartExtras';
import { updateRouteQuery } from '@/site/shared/routing/routeQuery';

const NOVINKI_BADGE_ID = 2;
const NOVINKI_SCROLL_DELAY_MS = 2500;
const NOVINKI_SCROLL_EXTRA_MS = 150;
const NOVINKI_SCROLL_DURATION_MS = 200;
const HOME_CATALOG_MENU_ID = 'homeCatalogMenu';
const EMPTY_CATALOG: Category[] = [];

// Страница и этот блок используют один запрос getItemsCat на город. Если нет
// ни SSR-данных, ни кеша, даём повторить загрузку при ошибке API.
function CatalogFallback({ city }: { city: string }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const loaded = useHomeStore(
    (state) => state.itemsCatCity === city && state.itemsCatSource === 'api'
  );
  useEffect(() => {
    if (loaded || !city) return;
    let active = true;
    useHomeStore
      .getState()
      .getItemsCat('home', city)
      .then(() => {
        const state = useHomeStore.getState();
        if (
          active &&
          (state.itemsCatCity !== city || state.itemsCatSource !== 'api')
        )
          setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, city, loaded]);
  return (
    <CatalogFeedback
      status={loaded ? 'empty' : failed ? 'error' : 'loading'}
      onRetry={() => {
        setFailed(false);
        setAttempt((value) => value + 1);
      }}
    />
  );
}

const findNovinkiTagId = (allTags: Tag[]) => {
  if (!Array.isArray(allTags)) {
    return null;
  }

  const tag = allTags.find((item) => {
    const name = String(item?.name || '')
      .trim()
      .toLowerCase();
    return name === 'новинки' || name === 'новинка' || name.includes('новин');
  });

  return tag?.id ?? null;
};

const applyNovinkiFilter = () => {
  const homeState = useHomeStore.getState();
  const novinkiTagId = findNovinkiTagId(homeState.all_tags);

  if (novinkiTagId != null) {
    useHomeStore.setState({
      tag_filter: novinkiTagId,
      badge_filter: '',
      text_filter: '',
    });
    return;
  }

  useHomeStore.setState({
    badge_filter: NOVINKI_BADGE_ID,
    tag_filter: '',
    text_filter: '',
  });
};

const isNovinkiFilterActive = (
  homeState: ReturnType<typeof useHomeStore.getState>
) => {
  const tagId = Number(homeState?.tag_filter);
  const badgeId = Number(homeState?.badge_filter);

  if (badgeId === NOVINKI_BADGE_ID) {
    return true;
  }

  if (!Number.isFinite(tagId) || tagId <= 0) {
    return false;
  }

  const novinkiTagId = findNovinkiTagId(homeState?.all_tags);
  return novinkiTagId != null && tagId === Number(novinkiTagId);
};

const scrollToNovinkiCatalogMenu = () => {
  let offset = 200;

  if (document.querySelector('.ContainerCardItemMobile')) {
    offset += 200;
  }

  const firstCard = document.querySelector(
    '.CardItemPC[name], .ContainerCardItemMobile [name]'
  );

  const firstName = firstCard?.getAttribute('name');
  if (firstName) {
    scroller.scrollTo(firstName, {
      duration: NOVINKI_SCROLL_DURATION_MS,
      delay: 0,
      smooth: 'easeInOutQuart',
      offset: -offset,
      isDynamic: true,
    });
    return;
  }

  const filterEl = document.getElementById(HOME_CATALOG_MENU_ID);
  const headerEl =
    document.querySelector('.headerNew') ||
    document.querySelector('.headerMobile');

  if (!filterEl || !headerEl) {
    return;
  }

  const filterHeight = Math.round(filterEl.getBoundingClientRect().height);

  scroller.scrollTo(HOME_CATALOG_MENU_ID, {
    duration: NOVINKI_SCROLL_DURATION_MS,
    delay: 0,
    smooth: 'easeInOutQuart',
    offset: -filterHeight,
    isDynamic: true,
  });
};

const runNovinkiScrollAndCleanup = (onUrlClean: () => void) => {
  if (typeof window === 'undefined') {
    onUrlClean?.();
    return () => {};
  }

  let cancelled = false;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const timerId = setTimeout(() => {
    if (cancelled) {
      return;
    }

    const scrollTimerId = setTimeout(() => {
      if (cancelled) {
        return;
      }

      scrollToNovinkiCatalogMenu();

      const cleanTimerId = setTimeout(() => {
        if (!cancelled) {
          onUrlClean?.();
        }
      }, NOVINKI_SCROLL_DURATION_MS + 50);

      timers.push(cleanTimerId);
    }, NOVINKI_SCROLL_EXTRA_MS);

    timers.push(scrollTimerId);
  }, NOVINKI_SCROLL_DELAY_MS);

  timers.push(timerId);

  return () => {
    cancelled = true;
    timers.forEach(clearTimeout);
  };
};

const normalizeCategoryLink = (value?: string | null) => {
  const raw = String(value ?? '').trim();
  if (!raw) return '';

  const withoutHash = raw.split('#')[0];
  const withoutQuery = withoutHash.split('?')[0];
  const withoutOrigin = withoutQuery.replace(/^https?:\/\/[^/]+/i, '');
  const withoutLeadingSlash = withoutOrigin.replace(/^\/+/, '');
  const withoutCityMenu = withoutLeadingSlash
    .replace(/^[^/]+\/menu\//i, '')
    .replace(/^menu\//i, '');

  const segment = withoutCityMenu.split('/').filter(Boolean).pop() || '';

  try {
    return decodeURIComponent(segment).toLowerCase();
  } catch {
    return segment.toLowerCase();
  }
};

export default React.memo(function CatItems({
  city,
  showCategoryHeadings = false,
  initialCatsItems,
}: {
  city: string;
  showCategoryHeadings?: boolean;
  initialCatsItems?: Category[];
}) {
  const novinkiScrollStopRef = useRef<() => void>(null);
  const router = useRouter();
  const isRouterReady = router.isReady;
  const replaceRoute = router.replace;
  const pathname =
    typeof router.asPath === 'string' ? router.asPath.split('?')[0] : '';
  const search =
    typeof router.query?.item === 'string' ? router.query.item : '';
  // На динамическом маршруте /[city]/menu/[category] сегмент категории попадает
  // в router.query.category. Это НЕ scroll-сигнал (он задуман для ?category= на
  // главной/меню): сама категория уже учитывается через переменную catygory из
  // пути. Иначе cleanupCategoryState зациклит router.replace на тот же URL.
  const isCategoryRoute =
    typeof router.pathname === 'string' &&
    router.pathname.includes('[category]');
  const search_category =
    !isCategoryRoute && typeof router.query?.category === 'string'
      ? router.query.category
      : '';
  const hasNovinkiQuery =
    isRouterReady &&
    Object.prototype.hasOwnProperty.call(router.query, 'novinki');

  let catygory = '';
  const skipMenuCategoryOnce =
    !isCategoryRoute &&
    typeof window !== 'undefined' &&
    getLocalStorageItem('ignoreMenuCategoryOnce') === '1';

  if (
    !skipMenuCategoryOnce &&
    pathname.split('menu/')[1] &&
    pathname.split('menu/')[1].length > 0
  ) {
    catygory = pathname.split('menu/')[1];
  }

  const [
    category,
    CatsItems,
    all_tags,
    getItem,
    closeModal,
    transition_menu_mobile,
    badge_filter,
    tag_filter,
    text_filter,
  ] = useHomeStore((state) => [
    state.category,
    state.CatsItems,
    state.all_tags,
    state.getItem,
    state.closeModal,
    state.transition_menu_mobile,
    state.badge_filter,
    state.tag_filter,
    state.text_filter,
  ]);
  const items = useCartStore((state) => state.items);
  const isHomeMobile = useHomeMobileLayout();
  const [thisCity] = useCitiesStore((state) => [state.thisCity]);

  const cartCountById = useMemo(() => {
    const counts = new Map<number, number>();
    for (const item of items ?? []) {
      const id = getExtraItemId(item);
      const count = Number(item?.count);
      if (!item?.disabled && Number.isFinite(count) && count > 0) {
        counts.set(id, (counts.get(id) ?? 0) + count);
      }
    }
    return counts;
  }, [items]);

  const catalogFilter = useMemo(
    () => ({ badge_filter, tag_filter, text_filter }),
    [badge_filter, tag_filter, text_filter]
  );

  const leafCategoryOrderById = useMemo(() => {
    const result = new Map<string, number>();
    let order = 0;

    (category || []).forEach((mainCat) => {
      const nestedCats = Array.isArray(mainCat?.cats) ? mainCat.cats : [];

      if (nestedCats.length > 0) {
        nestedCats.forEach((nested) => {
          const nestedId = String(nested?.id ?? '').trim();

          if (nestedId.length > 0 && !result.has(nestedId)) {
            result.set(nestedId, order);
            order += 1;
          }
        });

        return;
      }

      const mainId = String(mainCat?.id ?? '').trim();

      if (mainId.length > 0 && !result.has(mainId)) {
        result.set(mainId, order);
        order += 1;
      }
    });

    return result;
  }, [category]);

  // Пока стор пуст (серверная отрисовка и первый кадр в браузере), карточки строятся
  // из пропсов страницы: так названия, состав и цены попадают в HTML без JavaScript.
  const itemsCatCity = useHomeStore((state) => state.itemsCatCity);
  const currentCity = !itemsCatCity || itemsCatCity === city;
  const sourceCatsItems =
    currentCity && Array.isArray(CatsItems) && CatsItems.length > 0
      ? CatsItems
      : Array.isArray(initialCatsItems)
        ? initialCatsItems
        : EMPTY_CATALOG;

  const routeGroups = useMemo(() => {
    const groups = catygory
      ? sourceCatsItems.filter(
          (item) => item.link === catygory || item.main_link === catygory
        )
      : sourceCatsItems;
    // API возвращает часть идентификаторов строками. Фильтр и отметка «Остро» используют числа.
    return groups.map((group) => ({
      ...group,
      items: (group.items ?? []).map((item) =>
        Array.isArray(item.tags)
          ? { ...item, tags: item.tags.map(Number) }
          : item
      ),
    }));
  }, [sourceCatsItems, catygory]);

  const visibleCats = useMemo(() => {
    const filtering = hasActiveHomeCatalogFilter(catalogFilter);
    const filteredCats = routeGroups
      .map((cat) =>
        filtering
          ? {
              ...cat,
              items: cat.items.filter((item) =>
                isHomeCatalogItemVisible(item, catalogFilter)
              ),
            }
          : cat
      )
      .filter((cat) => cat.items.length > 0);

    // При неполном дереве из CMS сохраняем порядок разделов серверного каталога.
    if (filteredCats.some((cat) => !leafCategoryOrderById.has(String(cat.id))))
      return filteredCats;
    return filteredCats.sort((a, b) => {
      return (
        (leafCategoryOrderById.get(String(a.id)) ?? 0) -
        (leafCategoryOrderById.get(String(b.id)) ?? 0)
      );
    });
  }, [routeGroups, catalogFilter, leafCategoryOrderById]);

  useEffect(() => {
    if (!isRouterReady) {
      return;
    }

    if (
      currentCity &&
      getItem &&
      search &&
      search.length > 0 &&
      CatsItems.length > 0
    ) {
      let find_item: Product | undefined;
      for (const cat of CatsItems) {
        for (const item of cat.items ?? []) {
          if (item.link === search) find_item = item;
        }
      }

      if (find_item && thisCity && find_item?.id) {
        getItem('home', thisCity, find_item?.id);

        let offset = 200;

        if (document.querySelector('.scrollCat.mobile')) {
          offset += 200;
        }

        setTimeout(() => {
          scroller.scrollTo(search, {
            duration: 200,
            delay: 0,
            smooth: 'easeInOutQuart',
            offset: -offset,
          });
        }, 150);
      } else {
        closeModal();
      }
    }
  }, [
    isRouterReady,
    search,
    CatsItems,
    getItem,
    thisCity,
    closeModal,
    currentCity,
  ]);

  useEffect(() => {
    if (!isRouterReady) {
      return;
    }

    if (!Array.isArray(CatsItems) || CatsItems.length === 0) {
      return;
    }

    if (typeof window !== 'undefined') {
      const pendingCategoryLink = getLocalStorageItem('goToCategoryLink');
      const effectiveCategoryLink =
        search_category?.length > 0 ? search_category : pendingCategoryLink;
      const normalizedTargetLink = normalizeCategoryLink(effectiveCategoryLink);

      if (category.length > 0 && normalizedTargetLink.length > 0) {
        let scroll_cat_id: Id = 0;
        for (const group of category) {
          const leaves = group.cats?.length ? group.cats : [group];
          const target = leaves.find(
            (cat) =>
              cat.id != null &&
              normalizeCategoryLink(cat.link) === normalizedTargetLink
          );
          if (target?.id != null) {
            scroll_cat_id = target.id;
            break;
          }
        }

        if (Number(scroll_cat_id) > 0) {
          const targetNodeId = 'cat' + scroll_cat_id;
          let attemptsLeft = 12;

          const cleanupCategoryState = () => {
            if (
              search_category?.length > 0 &&
              typeof replaceRoute === 'function'
            ) {
              replaceRoute(
                updateRouteQuery(
                  window.location.pathname +
                    window.location.search +
                    window.location.hash,
                  'category',
                  null
                ),
                undefined,
                {
                  shallow: true,
                  scroll: false,
                }
              );
            } else {
              const state = {},
                title = '',
                url =
                  window.location.pathname +
                  window.location.search +
                  window.location.hash;

              window.history.pushState(state, title, url);
            }

            removeLocalStorageItem('goToCategoryLink');
            removeLocalStorageItem('ignoreMenuCategoryOnce');
          };

          const tryScrollToCategory = () => {
            const targetNode = document.getElementById(targetNodeId);

            if (!targetNode && attemptsLeft > 0) {
              attemptsLeft -= 1;
              setTimeout(tryScrollToCategory, 120);
              return;
            }

            if (!targetNode) {
              return;
            }

            let offset = 70;

            if (document.querySelector('.ContainerCardItemMobile')) {
              offset += 120;
            }

            setTimeout(() => {
              scroller.scrollTo(targetNodeId, {
                duration: 200,
                delay: 0,
                smooth: 'easeInOutQuart',
                offset: -offset,
              });
            }, 150);

            cleanupCategoryState();
          };

          tryScrollToCategory();
        } else if (normalizedTargetLink.length > 0) {
          removeLocalStorageItem('goToCategoryLink');
          removeLocalStorageItem('ignoreMenuCategoryOnce');
        }
      }
    }
  }, [isRouterReady, replaceRoute, search_category, category, CatsItems]);

  const categoryCount = Array.isArray(CatsItems) ? CatsItems.length : 0;
  useEffect(() => {
    if (!hasNovinkiQuery) {
      novinkiScrollStopRef.current?.();
      novinkiScrollStopRef.current = null;
      return;
    }

    if (categoryCount === 0) {
      return;
    }

    const homeState = useHomeStore.getState();
    const novinkiTagId = findNovinkiTagId(homeState.all_tags);
    const tagFilter = Number(homeState.tag_filter);
    const badgeFilter = Number(homeState.badge_filter);

    const needsTagFilter =
      novinkiTagId != null &&
      (tagFilter !== Number(novinkiTagId) || badgeFilter === NOVINKI_BADGE_ID);
    const needsBadgeFilter =
      novinkiTagId == null && badgeFilter !== NOVINKI_BADGE_ID;

    if (needsTagFilter || needsBadgeFilter) {
      applyNovinkiFilter();
      return;
    }

    if (!isNovinkiFilterActive(homeState)) {
      return;
    }

    if (novinkiScrollStopRef.current) {
      return;
    }

    const cleanNovinkiUrl = () => {
      novinkiScrollStopRef.current = null;

      if (
        typeof replaceRoute === 'function' &&
        pathname &&
        new URLSearchParams(window.location.search).has('novinki')
      ) {
        replaceRoute(
          updateRouteQuery(
            window.location.pathname +
              window.location.search +
              window.location.hash,
            'novinki',
            null
          ),
          undefined,
          { shallow: true, scroll: false }
        );
      }
    };

    novinkiScrollStopRef.current = runNovinkiScrollAndCleanup(cleanNovinkiUrl);

    return () => {
      novinkiScrollStopRef.current?.();
      novinkiScrollStopRef.current = null;
    };
  }, [
    hasNovinkiQuery,
    categoryCount,
    all_tags,
    tag_filter,
    badge_filter,
    pathname,
    replaceRoute,
  ]);

  useEffect(() => {
    let scrollTimer: number;
    const hashTimer = window.setTimeout(() => {
      const hash = getLocalStorageItem('goTo');

      if (hash) {
        removeLocalStorageItem('goTo');

        let offset = 70;

        if (document.querySelector('.scrollCat.mobile')) {
          offset += 70;
        }

        scrollTimer = window.setTimeout(() => {
          scroller.scrollTo('cat' + hash, {
            duration: 200,
            delay: 0,
            smooth: 'easeInOutQuart',
            offset: -offset,
          });
        }, 150);
      }
    }, 300);
    return () => {
      window.clearTimeout(hashTimer);
      window.clearTimeout(scrollTimer);
    };
  }, []);

  if (!sourceCatsItems.length)
    return <CatalogFallback key={city} city={city} />;

  return (
    <>
      <Filter
        groups={routeGroups}
        mobile={isHomeMobile}
        criteria={catalogFilter}
      />
      {!visibleCats.length && (
        <CatalogFeedback
          status="empty"
          filtered={hasActiveHomeCatalogFilter(catalogFilter)}
        />
      )}
      {visibleCats.map((cat, index) => (
        <CatalogGrid
          key={cat.id}
          mobile={isHomeMobile}
          name={'cat' + cat.main_id}
          id={'cat' + cat.id}
          first={index === 0}
          last={index === visibleCats.length - 1}
          title={
            showCategoryHeadings
              ? String(cat.name ?? cat.main_name ?? '').trim()
              : undefined
          }
          style={
            isHomeMobile
              ? { transform: `translateY(${transition_menu_mobile})` }
              : undefined
          }
        >
          {cat.items.map((item, position) => (
            <CatalogItem
              key={item.id}
              item={item}
              count={cartCountById.get(Number(item.id)) || 0}
              mobile={isHomeMobile}
              isPriority={index === 0 && position === 0}
            />
          ))}
        </CatalogGrid>
      ))}
    </>
  );
});
