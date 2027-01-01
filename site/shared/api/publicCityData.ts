import { api } from './client';

// Только публичные данные SSR. Совпадающие запросы делят один ответ до
// завершения запроса, затем следующий переход получает свежие данные.
function byCity<T>(load: (city: string) => Promise<T>) {
  const pending = new Map<string, Promise<T>>();
  return (city: string) => {
    const active = pending.get(city);
    if (active) return active;
    const request = load(city).finally(() => pending.delete(city));
    pending.set(city, request);
    return request;
  };
}

export const loadFooter = byCity((city) =>
  api('contacts', {
    type: 'get_page_info',
    catalog_mode: 'none',
    city_id: city,
    page: 'info',
  })
);

export const loadCatalog = byCity((city) =>
  api('home', { type: 'get_items_cat', city_id: city })
);

export const loadLocations = byCity((city) =>
  api('contacts', { type: 'get_addr_zone_web', city_id: city })
);
