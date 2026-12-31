import { useEffect } from 'react';
import {
  useCitiesStore,
  useCartStore,
  useHeaderStoreNew,
} from '@/site/entities/session';
import type {
  CatalogPayload,
  FooterLinks,
} from '@/site/entities/session/model/contracts';
import type { SiteCity, SitePageProps } from '@/site/shared/model/siteTypes';
import { hasCartCatalog } from '@/site/shared/lib/cityCart';

export interface CityData extends SitePageProps, Partial<CatalogPayload> {
  cities?: SiteCity[];
  links?: FooterLinks;
  schema?: unknown;
}

export type CityPageProps<T = unknown> = { data1: CityData & T };

export function syncPageCart(data: Partial<CatalogPayload>, changed: boolean) {
  const cart = useCartStore.getState();
  if (hasCartCatalog(data)) {
    cart.setAllItems(data.all_items);
    cart.setFreeItems(data.free_items);
    cart.setNeedDops(data.need_dop);
  } else if (changed) {
    // Не используем цены предыдущего города и не перезаписываем сохранённую корзину.
    cart.setAllItems([]);
    cart.setFreeItems([]);
    cart.setNeedDops([]);
    return;
  }
  cart.getCartLocalStorage();
}

export function useCityPage(data: CityData, activePage: string) {
  useEffect(() => {
    const { city, cities } = data;
    const location = useCitiesStore.getState();
    const changed = location.thisCity !== city;
    if (changed) {
      const list = Array.isArray(cities) ? cities : [];
      location.setThisCity(city);
      location.setThisCityRu(
        list.find((item) => item?.link === city)?.name ?? ''
      );
      location.setThisCityList(list);
    }
    syncPageCart(data, changed);
    useHeaderStoreNew.getState().setActivePage(activePage);
  }, [data, activePage]);
}
