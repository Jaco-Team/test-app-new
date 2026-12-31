import { recommendationsByCity, sampleGroups, page, tags } from '@stories/entities/product/model/fixtures';
import samaraPrices from '@stories/entities/product/model/prices.samara.json';
import { banners } from '@stories/widgets/home/ui/banner-list/banners';
import menu from './menu.json';
import samara from './samara.json';

const prices: Record<string, string> = samaraPrices;
const products = new Map(sampleGroups.flatMap((group) => group.items.map((item) => [item.id, item] as const)));
const samaraGroups = sampleGroups.map((group, index) => ({
  ...group,
  items: samara.groups[index].map((id) => {
    const item = products.get(id);
    if (!item) throw new Error(`Отсутствует блюдо ${id} из каталога Самары`);
    return { ...item, price: prices[id] ?? item.price, recommendationIds: recommendationsByCity.samara[id] };
  }),
}));

function catalog(groups: typeof sampleGroups, city: string) {
  const items = groups.flatMap((group) => group.items);
  return {
    items, groups, tags,
    banners: banners.map((banner) => ({
      ...banner, city,
      items: banner.items?.map((item) => items.find((product) => product.id === item.id) ?? item),
    })),
  };
}

const catalogs = {
  togliatti: { ...catalog(sampleGroups, 'Тольятти'), page },
  samara: { ...catalog(samaraGroups, 'Самара'), page: samara.page },
};

export function cityCatalog(city: string) {
  return city === 'Самара' ? catalogs.samara : catalogs.togliatti;
}

// На маршруте категории в сетку попадают только нужные группы. Корзина всегда видит весь каталог.
export function menuSection(city: string, slug: string, source: ReturnType<typeof cityCatalog>) {
  const sections: Record<string, { page_h: string; content: string; ids: string[] }> =
    city === 'Самара' ? menu.samara : menu.togliatti;
  if (!slug) return source;
  if (!Object.hasOwn(sections, slug)) return undefined;
  const section = sections[slug];
  return { ...source, page: section, groups: source.groups.filter(({ id }) => section.ids.includes(id)) };
}
