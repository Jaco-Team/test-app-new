import Router from 'next/router';
import { readInteger } from './numbers';
import { api } from '@/site/shared/api/client';
import { reachGoal, reachGoalMain } from '@/site/shared/analytics/metrika';
import { getHolidayHoursHeight } from '@/site/shared/lib/holidayHours';
import {
  getRecommendationLimit,
  isRecommendationsEnabled,
} from '@/site/shared/lib/recommendations';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  removeLocalStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import { updateRouteQuery } from '@/site/shared/routing/routeQuery';
import type { StateCreator } from 'zustand';
import { promotionResolver } from './promotions';
import { createRecommendations } from './recommendations';
import type {
  Stores,
  Id,
  Tag,
  TextChange,
  ModalClick,
  Product,
  Category,
  CatalogSnapshot,
  Banner,
  Carousel,
  ProductSnapshot,
  ProductOptions,
  PromotionDetails,
  PendingRequest,
} from './contracts';

export interface CatalogState {
  bannerList: Banner[];
  bannersCity: string;
  bannersToken: string;
  bannersLoadedAt: number;
  itemsCatCity: string;
  itemsCatLoadedAt: number;
  itemsCatSource: string;
  CatsItems: Category[];
  category: Category[];
  openItem: Product | null;
  openItemStack: ProductSnapshot[];
  isOpenModal: boolean;
  typeModal: string;
  typeModal_dop: string;
  foodValue: boolean;
  activeSlider: boolean;
  openModalBanner: boolean;
  banner: Banner | null;
  swiper: Carousel | null;
  openBannerItems: Product[];
  typePromo: number;
  cat_position: boolean;
  isOpenFilter: boolean;
  filterActive: boolean;
  transition_menu_mobile: string;
  CatsItemsCopy: Category[];
  tag_filter: Id;
  badge_filter: Id;
  text_filter: string;
  all_tags: Tag[];
  pageBanner: Banner | null;
  openItemCard: boolean;
  item_card: Product | null;
  applyCurrentFilters(): void;
  resetProductDialogs(): void;
  closeItemModal(): void;
  resetFilter(): void;
  setAllTags(tags: Tag[]): void;
  filterText(event?: TextChange): void;
  filterItemsBadge(res?: Id, skipScroll?: boolean): void;
  filterItems(res?: Id, skipScroll?: boolean): void;
  scrollToTargetAdjusted(): void;
  setActiveFilter(value: boolean): void;
  setMenuCatPosition(value: boolean): void;
  setActiveModalCardItemMobile(active: boolean, type?: string): void;
  getBanners(this_module: 'home', city: string): Promise<Banner[]>;
  getOneBanner(this_module: 'home', city: string, link: string): Promise<void>;
  getItemsCat(this_module: 'home', city: string): Promise<CatalogSnapshot>;
  seedItemsCatFromPage(
    cats?: Category[],
    allItems?: Product[],
    city?: string
  ): CatalogSnapshot;
  setCategory(cats?: Category[]): void;
  getItem(
    this_module: 'home',
    city: string,
    item_id: Id,
    type?: string | number,
    options?: ProductOptions
  ): Promise<void>;
  closeModal(): void;
  navigate(typeModal: string): void;
  navigate_dop(typeModal_dop: string): void;
  closeTypeModal(event?: ModalClick): void;
  closeTypeModal_dop(event?: ModalClick): void;
  setActiveBanner(active: boolean, banner?: Banner, swiper?: Carousel): void;
  dataForActia(banner: Banner): PromotionDetails;
}

const BANNERS_CACHE_TTL_MS = 10000;
const ITEMS_CAT_CACHE_TTL_MS = 15000;
const ITEMS_CAT_LOCAL_CACHE_PREFIX = 'itemsCatCacheV2:';
const ITEMS_CAT_LOCAL_CACHE_TTL_MS = 1000 * 60 * 60 * 12;

function emptyCatalog(city: string) {
  return {
    category: [],
    CatsItems: [],
    CatsItemsCopy: [],
    itemsCatCity: city,
    itemsCatLoadedAt: 0,
    itemsCatSource: 'none',
  };
}

function getItemsCatCacheKey(city = '') {
  const safeCity = String(city ?? '')
    .trim()
    .toLowerCase();
  return safeCity.length > 0
    ? `${ITEMS_CAT_LOCAL_CACHE_PREFIX}${safeCity}`
    : '';
}

function readItemsCatCache(city = '') {
  const cacheKey = getItemsCatCacheKey(city);
  if (!cacheKey) return null;

  const payload = getLocalStorageJson<CatalogSnapshot & { loadedAt: number }>(
    cacheKey,
    null
  );
  if (!payload || typeof payload !== 'object') return null;

  const loadedAt = Number(payload?.loadedAt || 0);
  if (!Number.isFinite(loadedAt) || loadedAt <= 0) return null;

  if (Date.now() - loadedAt > ITEMS_CAT_LOCAL_CACHE_TTL_MS) {
    removeLocalStorageItem(cacheKey);
    return null;
  }

  const category = Array.isArray(payload?.category) ? payload.category : [];
  const items = Array.isArray(payload?.items) ? payload.items : [];

  if (!category.length || !items.length) return null;

  return {
    category,
    items,
    loadedAt,
  };
}

function saveItemsCatCache(
  city = '',
  category: Category[] = [],
  items: Category[] = []
) {
  const cacheKey = getItemsCatCacheKey(city);
  if (!cacheKey) return false;

  const safeCategory = Array.isArray(category) ? category : [];
  const safeItems = Array.isArray(items) ? items : [];

  if (!safeCategory.length || !safeItems.length) return false;

  return setLocalStorageItem(
    cacheKey,
    JSON.stringify({
      loadedAt: Date.now(),
      category: safeCategory,
      items: safeItems,
    })
  );
}

function hasDetailedItemsPayload(items: Product[] = []) {
  const safeItems = Array.isArray(items) ? items : [];

  return safeItems.some((item) => {
    if (!item || typeof item !== 'object') return false;

    return (
      Object.prototype.hasOwnProperty.call(item, 'marc_desc') ||
      Object.prototype.hasOwnProperty.call(item, 'tmp_desc') ||
      Object.prototype.hasOwnProperty.call(item, 'count_part') ||
      Object.prototype.hasOwnProperty.call(item, 'count_part_new') ||
      Object.prototype.hasOwnProperty.call(item, 'weight') ||
      Object.prototype.hasOwnProperty.call(item, 'size_pizza')
    );
  });
}

// Не добавляем вторую запись при открытии прямой ссылки и при переходах назад/вперёд.
function setProductRoute(product: Product | null, parent?: Product | null) {
  const { pathname, search, hash } = window.location;
  const slug = product?.link || null;
  const state =
    product && slug
      ? { item_id: product.id, item_name: product.name, parent_id: parent?.id }
      : {};
  if (new URLSearchParams(search).get('item') === slug) {
    // У прямой ссылки исходная запись Next ещё не содержит id для popstate.
    if (slug && !window.history.state?.item_id) {
      window.history.replaceState({ ...window.history.state, ...state }, '');
    }
    return;
  }
  window.history.pushState(
    state,
    '',
    updateRouteQuery(pathname + search + hash, 'item', slug)
  );
}

// Запоздалый ответ не должен открывать карточку поверх другой страницы или блюда.
let productRequest = 0;

export function createCatalogModel(stores: Stores): StateCreator<CatalogState> {
  const {
    getCartItemIdsForRecommendations,
    normalizeProductRecommendations,
    normalizeRecommendationsResponse,
    fetchRecommendations,
  } = createRecommendations(stores);
  let bannerRequest: PendingRequest<Banner[]> | undefined;
  let catalogRequest: PendingRequest<CatalogSnapshot> | undefined;
  const bannerToken = () =>
    getLocalStorageItem('token') || stores.header.getState().token || '';
  const currentCity = (city: string) => {
    const active = stores.cities.getState().thisCity;
    return !active || active === city;
  };
  return (set, get) => ({
    bannerList: [],
    bannersCity: '',
    bannersToken: '',
    bannersLoadedAt: 0,
    itemsCatCity: '',
    itemsCatLoadedAt: 0,
    itemsCatSource: 'none',
    CatsItems: [],
    category: [],
    openItem: null,
    openItemStack: [],
    isOpenModal: false,
    typeModal: 'start',
    typeModal_dop: 'start',
    foodValue: false,

    activeSlider: true,

    openModalBanner: false,
    banner: null,
    swiper: null,

    openBannerItems: [],
    typePromo: 0,

    // стили для меню категории в мобилке, в зависимости от скролла
    cat_position: false,

    isOpenFilter: false,
    filterActive: false,
    //transition_menu_pc: '1.1552346570397vw',
    transition_menu_mobile: '0',
    CatsItemsCopy: [],
    // tag_filter: [],
    tag_filter: '',
    badge_filter: '',
    text_filter: '',
    all_tags: [],

    pageBanner: null,

    openItemCard: false,
    item_card: null,

    // Состояние фильтра применяется при рендере каталога (cardItems.js).
    applyCurrentFilters: () => {},

    resetProductDialogs: () => {
      productRequest++;
      set({
        isOpenModal: false,
        openItem: null,
        typeModal: 'start',
        openItemStack: [],
        openItemCard: false,
        item_card: null,
        typeModal_dop: 'start',
        foodValue: false,
      });
    },

    closeItemModal: () => {
      productRequest++;
      setProductRoute(get().openItem);
      set({
        openItemCard: false,
        item_card: null,
        typeModal_dop: 'start',
        foodValue: false,
      });
    },

    // сброс фильтра на главной странице
    resetFilter: () => {
      set({
        badge_filter: '',
        tag_filter: '',
        text_filter: '',
      });
    },

    // установить тэги для фильтра на главной странице
    setAllTags: (tags) => {
      set({
        all_tags: tags,
      });
    },

    // фильтр по наименованию товара на главной странице
    filterText: (event) => {
      if (!event) {
        set({ text_filter: '' });
        get().resetFilter();

        return;
      }

      const text_filter = event.target.value;

      if (text_filter) {
        stores.profile
          .getState()
          .saveUserActions('choose_tag_text', text_filter);

        set({ text_filter, badge_filter: '', tag_filter: '' });
        get().scrollToTargetAdjusted();
      } else {
        get().resetFilter();
      }
    },

    // фильтр товаров по badges на главной странице
    filterItemsBadge: (res, skipScroll = false) => {
      const badge_filter = get().badge_filter;

      set({ tag_filter: '', text_filter: '' });

      if (readInteger(res) !== readInteger(badge_filter)) {
        if (readInteger(res) === 2) {
          stores.profile.getState().saveUserActions('choose_tag', 'Новинка');

          const cityId = stores.cities.getState().thisCity;
          reachGoal('choose_tag', { tag: 'Новинка' }, cityId ?? undefined);
          reachGoal('Тэг Новинка', { tag: 'Новинка' }, cityId ?? undefined);
          reachGoalMain('click_tag_novinka');
        }

        if (readInteger(res) === 1) {
          reachGoalMain('click_tag_hit');
        }

        if (!skipScroll) {
          get().scrollToTargetAdjusted();
        }
        set({ badge_filter: res, tag_filter: '', text_filter: '' });
      } else {
        get().resetFilter();
      }
    },

    // фильтр товаров по тэгам на главной странице
    filterItems: (res, skipScroll = false) => {
      const tag_filter = get().tag_filter;

      if (readInteger(res) !== readInteger(tag_filter)) {
        const all_tags = get().all_tags;

        const find_tag = all_tags?.find(
          (tag) => readInteger(tag.id) === readInteger(res)
        );

        const cityId = stores.cities.getState().thisCity;

        reachGoal('choose_tag', { tag: find_tag?.name }, cityId ?? undefined);
        reachGoal(
          `Тэг ${find_tag?.name}`,
          { tag: find_tag?.name },
          cityId ?? undefined
        );

        stores.profile.getState().saveUserActions('choose_tag', find_tag?.name);

        if (!skipScroll) {
          get().scrollToTargetAdjusted();
        }
        set({ tag_filter: res, badge_filter: '', text_filter: '' });
      } else {
        get().resetFilter();
      }
    },

    // скролл к списку товаров на главной при выборе тега или баджа в фильтре
    scrollToTargetAdjusted: () => {
      const height = (selector: string) =>
        document.querySelector(selector)?.getBoundingClientRect().height ?? 0;
      const offsetPosition = stores.header.getState().matches
        ? height('.BannerMobile') -
          height('.headerMobile') -
          height('.menuCatMobile') * 0.75
        : height('.BannerPC') + height('.headerNew') / 2;

      window.scrollTo({
        top: offsetPosition + getHolidayHoursHeight(),
        //top: 0,
        behavior: 'smooth',
      });
    },

    // открыть/закрыть фильтр на главной странице
    setActiveFilter: (value) => {
      //const matches = stores.header.getState().matches;

      if (value) {
        // if(matches) {
        //const filter = document.querySelector('.filterMobile')?.getBoundingClientRect().height;

        //const width = document.querySelector('.headerMobile')?.getBoundingClientRect().width;

        //const transition_menu_mobile = (100 * ((filter) / width)) + 3.4188034188034 + 'vw';

        //set({transition_menu_mobile})

        // } else {
        //   const filter = document.querySelector('.filterPC')?.getBoundingClientRect().height;

        //   const width = document.getElementById('headerNew')?.getBoundingClientRect().width;

        //   const transition_menu_pc = (100 * ((filter) / width)) + 2.3104693140794 + 'vw';

        //   set({transition_menu_pc})
        // }

        setTimeout(() => {
          set({ filterActive: value });
        }, 500);
      } else {
        set({ filterActive: value });
        // set({ filterActive: value, transition_menu_mobile: '0', transition_menu_pc: '1.1552346570397vw' })
      }

      set({ isOpenFilter: value });

      if (!value) {
        //get().resetFilter();
      }
    },

    // установить стили для меню категории в мобилке, в зависимости от скролла
    setMenuCatPosition: (value) => {
      set({ cat_position: value });
    },

    setActiveModalCardItemMobile: (active, type) => {
      if (active == false) {
        const state = {},
          title = '',
          url = updateRouteQuery(
            window.location.pathname +
              window.location.search +
              window.location.hash,
            'item',
            null
          );

        window.history.pushState(state, title, url);

        if (type && type === 'dop') {
          set({ item_card: null });
        } else {
          get().closeModal();
          return;
        }
      }

      if (type && type === 'dop') {
        set({ openItemCard: active });
      } else {
        set({ isOpenModal: active });
      }
    },

    // getBanners: async (this_module, city) => {
    //   let token = '';

    //   if (typeof window !== 'undefined') {
    //     token = localStorage.getItem('token');
    //   }

    //   let data = {
    //     type: 'get_banners',
    //     city_id: city,
    //     token: token
    //   };

    //   let activePage = stores.header.getState().activePage;

    //   const json = await api(this_module, data);

    //   let bannerList = [];

    //   if( activePage == 'akcii' ){
    //     bannerList = json?.banners?.filter( (item) => readInteger(item.is_active_actii) == 1 );
    //   }

    //   if( activePage == 'home' || activePage == 'category' ){
    //     bannerList = json?.banners?.filter( (item) => readInteger(item.is_active_home) == 1 );
    //   }

    //   set({
    //     bannerList,
    //   });
    // },

    getBanners: async (this_module, city) => {
      if (!city) {
        return get().bannerList;
      }

      const token = bannerToken();
      const requestKey = `${city}|${token}`;
      // Смена контекста отменяет прежний запрос и при попадании в кэш.
      if (bannerRequest?.key !== requestKey) bannerRequest = undefined;
      if (get().bannersToken !== token) {
        set({
          bannerList: [],
          bannersCity: '',
          bannersToken: token,
          bannersLoadedAt: 0,
        });
      }
      const now = Date.now();
      const { bannerList, bannersCity, bannersToken, bannersLoadedAt } = get();

      if (
        bannersCity === city &&
        bannersToken === token &&
        Array.isArray(bannerList) &&
        bannerList.length > 0 &&
        now - Number(bannersLoadedAt || 0) < BANNERS_CACHE_TTL_MS
      ) {
        return bannerList;
      }

      if (bannerRequest) return bannerRequest.promise;

      const data = {
        type: 'get_banners' as const,
        city_id: city,
        token: token,
      };

      const promise = api(this_module, data)
        .catch(() => null)
        .then((json) => {
          if (
            bannerRequest?.promise !== promise ||
            !currentCity(city) ||
            bannerToken() !== token
          )
            return [];
          if (json?.st === false || !Array.isArray(json?.banners)) {
            const state = get();
            if (state.bannersCity === city && state.bannersToken === token)
              return state.bannerList;
            // Список акций сможет взять исходные баннеры страницы из SSR.
            set({ bannerList: [], bannersCity: '', bannersLoadedAt: 0 });
            return [];
          }

          const nextBannerList = json.banners;

          set({
            bannerList: nextBannerList,
            bannersCity: city,
            bannersToken: token,
            bannersLoadedAt: Date.now(),
          });

          return nextBannerList;
        })
        .finally(() => {
          if (bannerRequest?.promise === promise) bannerRequest = undefined;
        });

      bannerRequest = { key: requestKey, promise };
      return promise;
    },

    getOneBanner: async (this_module, city, link) => {
      let token = '';

      if (typeof window !== 'undefined') {
        token = getLocalStorageItem('token') || '';
      }

      const data = {
        type: 'get_banner_one' as const,
        city_id: city,
        name: link,
        token: token,
      };

      const json = await api(this_module, data);

      if (!json?.banner) {
        stores.profile.getState().saveUserActions('open_page_false', '');

        void Router.push('/' + city + '/akcii');
      } else {
        stores.profile
          .getState()
          .saveUserActions('open_page_banner', json?.banner?.name);

        set({
          pageBanner: json?.banner,
        });
      }
    },

    getItemsCat: async (this_module, city) => {
      if (!city) {
        return {
          category: get().category,
          items: get().CatsItems,
        };
      }

      const now = Date.now();
      if (catalogRequest?.key !== city) catalogRequest = undefined;
      const current = get();
      const storageCache =
        current.itemsCatCity !== city || !current.CatsItems?.length
          ? readItemsCatCache(city)
          : null;

      if (storageCache) {
        set({
          CatsItems: storageCache.items,
          category: storageCache.category,
          CatsItemsCopy: storageCache.items,
          itemsCatCity: city,
          itemsCatLoadedAt: storageCache.loadedAt,
          itemsCatSource: 'cache',
        });
      }

      const {
        CatsItems,
        category,
        itemsCatCity,
        itemsCatLoadedAt,
        itemsCatSource,
      } = get();

      if (
        itemsCatSource === 'api' &&
        itemsCatCity === city &&
        Array.isArray(CatsItems) &&
        CatsItems.length > 0 &&
        now - Number(itemsCatLoadedAt || 0) < ITEMS_CAT_CACHE_TTL_MS
      ) {
        return {
          category,
          items: CatsItems,
        };
      }

      if (catalogRequest) return catalogRequest.promise;

      const data = {
        type: 'get_items_cat' as const,
        city_id: city,
      };

      const promise = api(this_module, data)
        .catch(() => null)
        .then((json) => {
          // При переходе А → Б → А первый и последний запросы имеют одинаковый ключ.
          if (catalogRequest?.promise !== promise || !currentCity(city))
            return { category: [], items: [] };
          if (
            json?.st === false ||
            !Array.isArray(json?.items) ||
            !Array.isArray(json?.main_cat)
          ) {
            const stateWithFallback = get();

            if (
              stateWithFallback.itemsCatCity === city &&
              Array.isArray(stateWithFallback?.CatsItems) &&
              stateWithFallback?.CatsItems.length > 0
            ) {
              return {
                category: stateWithFallback.category,
                items: stateWithFallback.CatsItems,
              };
            }

            const storageFallback = readItemsCatCache(city);

            if (storageFallback) {
              set({
                CatsItems: storageFallback.items,
                category: storageFallback.category,
                CatsItemsCopy: storageFallback.items,
                itemsCatCity: city,
                itemsCatLoadedAt: storageFallback.loadedAt,
                itemsCatSource: 'cache',
              });
            } else if (get().itemsCatCity !== city) set(emptyCatalog(city));

            return {
              category: get().category,
              items: get().CatsItems,
            };
          }

          set({
            CatsItems: json?.items,
            category: json?.main_cat,

            // для тестов фильтра на главной
            CatsItemsCopy: json?.items,
            itemsCatCity: city,
            itemsCatLoadedAt: Date.now(),
            itemsCatSource: 'api',
          });

          saveItemsCatCache(city, json?.main_cat, json?.items);

          return {
            category: json?.main_cat,
            items: json?.items,
          };
        })
        .finally(() => {
          if (catalogRequest?.promise === promise) catalogRequest = undefined;
        });

      catalogRequest = { key: city, promise };
      return promise;
    },

    seedItemsCatFromPage: (cats = [], allItems = [], city = '') => {
      const safeCats = Array.isArray(cats) ? cats : [];
      const safeAllItems = Array.isArray(allItems) ? allItems : [];
      const safeCity = String(city ?? '').trim();
      if (safeCity && catalogRequest?.key !== safeCity)
        catalogRequest = undefined;
      if (safeCity && get().itemsCatCity !== safeCity)
        set(emptyCatalog(safeCity));
      const { itemsCatSource, itemsCatCity } = get();
      const currentCatsItems = Array.isArray(get().CatsItems)
        ? get().CatsItems
        : [];

      if (
        currentCatsItems.length > 0 &&
        (itemsCatSource === 'api' || itemsCatSource === 'cache') &&
        (safeCity.length === 0 || itemsCatCity === safeCity)
      ) {
        return {
          category: get().category,
          items: currentCatsItems,
        };
      }

      const normalizedCategory = safeCats.map((cat) => {
        const nestedCats = Array.isArray(cat?.cats) ? cat.cats : [];

        return {
          ...cat,
          cats: nestedCats.map((nested) => ({
            ...nested,
            cats: Array.isArray(nested?.cats) ? nested.cats : [],
            parent_id: nested?.parent_id ?? cat?.id ?? '0',
            main_link: nested?.main_link ?? cat?.main_link ?? cat?.link ?? '',
          })),
          parent_id: cat?.parent_id ?? '0',
          main_link: cat?.main_link ?? cat?.link ?? '',
        };
      });

      const hasNestedCategories = normalizedCategory.some(
        (cat) => Array.isArray(cat?.cats) && cat.cats.length > 0
      );
      const hasDetailedItems = hasDetailedItemsPayload(safeAllItems);

      if (!hasDetailedItems) {
        if (normalizedCategory.length > 0) {
          set({
            category: normalizedCategory,
          });
        }

        return {
          category:
            normalizedCategory.length > 0 ? normalizedCategory : get().category,
          items: currentCatsItems,
        };
      }

      const leafCategories = hasNestedCategories
        ? normalizedCategory.flatMap((mainCat) =>
            (mainCat.cats || []).map((nested) => ({
              ...nested,
              main_id: mainCat.id,
              main_link: mainCat.main_link || mainCat.link || '',
              parent_id: nested?.parent_id ?? mainCat.id,
            }))
          )
        : normalizedCategory.map((cat) => ({
            ...cat,
            main_id: cat?.main_id ?? cat?.id,
            main_link: cat?.main_link ?? cat?.link ?? '',
            parent_id: cat?.parent_id ?? cat?.id,
          }));

      const itemsByCategory = new Map<string, Product[]>();

      safeAllItems.forEach((item) => {
        const catId = String(item?.cat_id ?? '');
        if (!catId) return;

        const group = itemsByCategory.get(catId);
        if (group) group.push(item);
        else itemsByCategory.set(catId, [item]);
      });

      const currentCatsById = new Map(
        currentCatsItems
          .map((cat) => [String(cat?.id ?? ''), cat] as const)
          .filter(([id]) => id.length > 0)
      );

      const leafById = new Map<string, Category>(
        leafCategories
          .map((cat) => [String(cat?.id ?? ''), cat] as const)
          .filter(([id]) => id.length > 0)
      );

      // SSR `cats` иногда содержит только верхний уровень (например: rolly/pizza/zakuski),
      // а `all_items` — фактические leaf-категории (4, 10, 13 ...). Добавляем недостающие
      // категории по данным из `all_items`, чтобы не схлопывать выдачу до одной категории.
      for (const [catId, catItems] of itemsByCategory.entries()) {
        if (leafById.has(catId)) continue;

        const firstItem = (catItems || [])[0] || {};
        const currentMeta = currentCatsById.get(catId);

        leafById.set(catId, {
          id: catId,
          name: String(currentMeta?.name ?? firstItem?.cat_name ?? '').trim(),
          main_id: String(
            currentMeta?.main_id ?? currentMeta?.parent_id ?? catId
          ),
          main_link: String(currentMeta?.main_link ?? ''),
          link: String(currentMeta?.link ?? ''),
          parent_id: String(currentMeta?.parent_id ?? catId),
        });
      }

      const categoriesForItems = Array.from(leafById.values());

      const fallbackCatsItems = categoriesForItems
        .map((cat) => {
          const catId = String(cat?.id ?? '');
          const catName = String(cat?.name ?? '');
          const items = (itemsByCategory.get(catId) || []).map((item) => ({
            ...item,
            cat_id: item?.cat_id ?? catId,
            cat_name: item?.cat_name ?? catName,
            marc_desc: item?.marc_desc ?? '',
            tmp_desc: item?.tmp_desc ?? '',
            count_part: item?.count_part ?? '',
            count_part_new: item?.count_part_new ?? item?.count_part ?? '',
            weight: item?.weight ?? 0,
            size_pizza: item?.size_pizza ?? '',
            tags: Array.isArray(item?.tags) ? item.tags : [],
          }));

          return {
            id: catId,
            name: catName,
            main_id: String(cat?.main_id ?? cat?.parent_id ?? cat?.id ?? ''),
            main_link: String(cat?.main_link ?? cat?.link ?? ''),
            link: String(cat?.link ?? ''),
            items,
          };
        })
        .filter((cat) => cat.items.length > 0);

      if (!fallbackCatsItems.length) {
        return {
          category: get().category,
          items: get().CatsItems,
        };
      }

      // Не даём фоллбеку деградировать уже загруженный полный список категорий.
      if (
        currentCatsItems.length > fallbackCatsItems.length &&
        currentCatsItems.length > 0
      ) {
        return {
          category: get().category,
          items: currentCatsItems,
        };
      }

      set({
        category: normalizedCategory,
        CatsItems: fallbackCatsItems,
        CatsItemsCopy: fallbackCatsItems,
        itemsCatCity: safeCity || get().itemsCatCity || '',
        itemsCatLoadedAt: Date.now(),
        itemsCatSource: 'seed',
      });

      return {
        category: normalizedCategory,
        items: fallbackCatsItems,
      };
    },

    setCategory: (cats) => {
      set({
        category: cats,
      });
    },

    // получение данных выбранного товара
    getItem: async (this_module, city, item_id, type, options = {}) => {
      const request = ++productRequest;
      const recommendationsEnabled = isRecommendationsEnabled(undefined);
      const cartItemIds = recommendationsEnabled
        ? getCartItemIdsForRecommendations()
        : [];
      const data = {
        type: 'get_item' as const,
        city_id: city,
        item_id: item_id,
        cart: cartItemIds.join(','),
      };

      let json = normalizeProductRecommendations(await api(this_module, data));

      if (request !== productRequest) return;
      if (!json?.id || !json?.name || json.st === false) {
        if (type === 'set') get().closeItemModal();
        else get().closeModal();
        return;
      }

      if (options?.withoutRecommendations || !recommendationsEnabled) {
        json = {
          ...json,
          recommendations: [],
          rec_uuid: '',
        };
      } else if (!type || type !== 'set') {
        const recommendationsJson = normalizeRecommendationsResponse(
          await fetchRecommendations({
            city,
            itemId: item_id,
            surface: 'item_page',
            limit: getRecommendationLimit(),
          })
        );

        json = {
          ...json,
          recommendations: recommendationsJson.recommendations,
          rec_uuid: recommendationsJson.rec_uuid,
        };
      }

      if (request !== productRequest) return;
      const currentStack = options?.forgetCurrentItem
        ? []
        : get().openItemStack || [];
      const currentOpenItem = get().openItem;
      const nextStack =
        options?.stackCurrentItem && currentOpenItem
          ? [
              ...currentStack,
              {
                openItem: currentOpenItem,
                typeModal: get().typeModal,
                foodValue: get().foodValue,
              },
            ]
          : currentStack;

      if (!options?.stackCurrentItem) {
        setProductRoute(json, type === 'set' ? currentOpenItem : null);
      }

      stores.profile
        .getState()
        .saveUserActions('open_item_home', json?.name, json?.price, item_id);

      window.ymDataLayer?.push({
        ecommerce: {
          currencyCode: 'RUB',
          detail: {
            products: [
              {
                id: item_id,
                name: json?.name,
                price: json?.price,
                //"brand": "Яндекс / Яndex",
                category: json?.cat_name,
                //"variant" : "Красный цвет",
                //"list": "Результаты поиска",
                position: 1,
              },
            ],
          },
        },
      });

      if (type && type === 'set') {
        set({
          openItemCard: true,
          item_card: json,
          typeModal_dop: 'start',
        });
      } else {
        set({
          isOpenModal: true,
          openItem: json,
          openItemCard: false,
          item_card: null,
          typeModal: 'start',
          foodValue: false,
          openItemStack: nextStack,
        });
      }
    },

    closeModal: () => {
      const stack = get().openItemStack || [];
      if (!stack.length) {
        setProductRoute(null);
        get().resetProductDialogs();
        return;
      }

      productRequest++;
      const previous = stack[stack.length - 1];
      setProductRoute(previous.openItem);
      set({
        isOpenModal: true,
        foodValue: previous.foodValue || false,
        openItem: previous.openItem,
        typeModal: previous.typeModal || 'start',
        openItemStack: stack.slice(0, -1),
      });
    },

    // навигация между модальными окнами товара
    navigate: (typeModal) => {
      if (get().typeModal === 'set' && typeModal !== 'set') productRequest++;
      if (typeModal === 'value') {
        set({ typeModal, foodValue: true });
      } else {
        set({ typeModal, foodValue: false });
      }
    },

    // навигация между модальными окнами товара открытыми в модалке сета
    navigate_dop: (typeModal_dop) => {
      if (typeModal_dop === 'value') {
        set({ typeModal_dop, foodValue: true });
      } else {
        set({ typeModal_dop, foodValue: false });
      }
    },

    // закрытие БЖУ/Cета товара
    closeTypeModal: (event) => {
      if ((get().openItemStack || []).length > 0) {
        return;
      }

      // target иногда может быть Text node
      const raw = event?.target;
      const target = raw?.nodeType === 3 ? raw.parentElement : raw;

      // 👇 если клик был внутри левой таблицы (FirstItem) — НИЧЕГО не делаем
      if (target?.closest?.('.FirstItem')) {
        return;
      }

      // твои старые исключения оставляем
      if (
        target?.classList?.contains('first_text') ||
        !target?.classList?.value ||
        target?.classList?.contains('MuiDialog-container') ||
        target?.classList?.contains('minus') ||
        target?.classList?.contains('plus') ||
        target?.classList?.contains('ItemName') ||
        target?.classList?.contains('ItemDesk')
      ) {
        return;
      }

      get().navigate('start');
    },

    // закрытие БЖУ/Cета товара при открытии в сете товара
    closeTypeModal_dop: (event) => {
      if (
        !event ||
        event.target.classList.contains('first_text') ||
        !event.target.classList.value ||
        event.target.classList.contains('MuiDialog-container') ||
        event.target.classList.contains('minus') ||
        event.target.classList.contains('plus')
      ) {
        return;
      } else {
        get().navigate_dop('start');
      }
    },

    // открытие/закрытие модального окна баннер на главное странице
    setActiveBanner: (active, banner, swiper) => {
      const currentSwiper = swiper ?? get().swiper;
      const details = banner
        ? promotionResolver(stores.cart.getState().allItems)(banner, true)
        : null;
      if (banner)
        stores.profile
          .getState()
          .saveUserActions('open_banner_home', banner.name);

      if (active) currentSwiper?.autoplay?.stop?.();
      else currentSwiper?.autoplay?.start?.();

      set({
        ...details,
        swiper: currentSwiper,
        activeSlider: !active,
        openModalBanner: active,
      });
    },

    dataForActia: (banner) => {
      return promotionResolver(stores.cart.getState().allItems)(banner);
    },
  });
}
