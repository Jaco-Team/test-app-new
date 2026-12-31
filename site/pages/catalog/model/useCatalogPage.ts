import { useEffect } from 'react';
import { useHomeStore } from '@/site/entities/session';
import type { Category, Tag } from '@/site/entities/session/model/contracts';
import {
  useCityPage,
  type CityData,
} from '@/site/features/city/model/useCityPage';

export interface CatalogData {
  cats: Category[];
  headerCategories?: Category[];
  tags: Tag[];
  category?: string;
  initialCatalog?: Category[];
}

export function useCatalogPage(
  data: CityData & CatalogData,
  section: 'home' | 'category'
) {
  useCityPage(data, section);
  useEffect(() => {
    const { city, cats, headerCategories, all_items, tags } = data;
    const catalog = useHomeStore.getState();
    catalog.getBanners('home', city);
    catalog.seedItemsCatFromPage(
      headerCategories?.length ? headerCategories : cats,
      all_items,
      city
    );
    catalog.getItemsCat('home', city);
    catalog.setAllTags(tags);
  }, [data]);
}
