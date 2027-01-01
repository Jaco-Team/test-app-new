import { useEffect } from 'react';
import { useCartStore, useHeaderStoreNew } from '@/site/entities/session';
import type {
  CatalogPayload,
  FooterLinks,
} from '@/site/entities/session/types';
import type { SiteCity, SitePageProps } from '@/site/shared/model/siteTypes';
import { hasCartCatalog } from '@/site/shared/lib/cityCart';
import {
  expandCartCatalog,
  type CompactCatalog,
} from '@/site/shared/api/cartCatalog';
import { commitCity } from './commitCity';
import { isCitySwitchActive } from './switchCity';

export interface CityData extends SitePageProps, Partial<CatalogPayload> {
  cities?: SiteCity[];
  links?: FooterLinks;
  schema?: unknown;
  cart_catalog?: CompactCatalog;
}

export type CityPageProps<T = unknown> = { data1: CityData & T };

// Выполняется только из эффекта страницы. Храним один снимок активного города.
// Не кешируем пользовательские строки, скидку и выбранный способ доставки.
let lastCatalog:
  { city: string; version: string; data: Required<CatalogPayload> } | undefined;

export function catalogForPage(page: Partial<CityData>) {
  const { cart_catalog: catalog, city } = page;
  if (!catalog || !city) return page;
  if (lastCatalog?.city === city && lastCatalog.version === catalog.version)
    return lastCatalog.data;
  const data = expandCartCatalog(catalog);
  lastCatalog = { city, version: catalog.version, data };
  return data;
}

export function syncPageCart(
  page: Partial<CityData>,
  changed: boolean,
  checkoutReset = false
) {
  const cart = useCartStore.getState();
  const data = catalogForPage(page);
  if (hasCartCatalog(data)) {
    if (cart.allItems !== data.all_items) cart.setAllItems(data.all_items);
    if (cart.freeItems !== data.free_items) cart.setFreeItems(data.free_items);
    if (cart.needDops !== data.need_dop) cart.setNeedDops(data.need_dop);
  } else if (changed || !cart.allItems.length) {
    // Не используем цены предыдущего города и не перезаписываем сохранённую корзину.
    cart.suspendCartCatalog({ checkoutReset });
    return;
  }
  cart.getCartLocalStorage({ checkoutReset });
}

export function useCityPage(data: CityData, activePage: string) {
  useEffect(() => {
    const { city, cities } = data;
    useHeaderStoreNew.getState().setActivePage(activePage);
    if (isCitySwitchActive(city)) return;
    const { changed, checkoutReset } = commitCity(
      city,
      Array.isArray(cities) ? cities : []
    );
    syncPageCart(data, changed, checkoutReset);
  }, [data, activePage]);
}
