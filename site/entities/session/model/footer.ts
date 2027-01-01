import { api } from '@/site/shared/api/client';
import type { StateCreator } from 'zustand';
import type { FooterLinks } from './contracts';

export interface FooterState {
  links: FooterLinks;
  linksCity: string;
  linksLoadedAt: number;
  activateCity(city: string | null): void;
  setLinks(links: FooterLinks, city?: string): void;
  getData(this_module: 'contacts', city: string): Promise<FooterLinks>;
}

const FOOTER_CACHE_TTL_MS = 30000;

export function createFooterModel(): StateCreator<FooterState> {
  return (set, get) => {
    // Ссылка на промис отличает первый запрос A от повторного после A → B → A.
    let pending: Promise<FooterLinks> | undefined;
    return {
      links: {},
      linksCity: '',
      linksLoadedAt: 0,

      activateCity(city) {
        if (get().linksCity === city) return;
        pending = undefined;
        set({ links: {}, linksCity: city ?? '', linksLoadedAt: 0 });
      },

      setLinks(links, city = get().linksCity) {
        if (!links || typeof links !== 'object' || Array.isArray(links)) return;
        pending = undefined;
        set({ links, linksCity: city, linksLoadedAt: Date.now() });
      },

      async getData(module, city) {
        if (!city) return {};
        get().activateCity(city);
        const { links, linksLoadedAt } = get();
        if (
          Object.keys(links).length &&
          Date.now() - linksLoadedAt < FOOTER_CACHE_TTL_MS
        )
          return links;
        if (pending) return pending;

        const request: Promise<FooterLinks> = api(module, {
          type: 'get_page_info',
          catalog_mode: 'none',
          city_id: city,
          page: 'info',
        })
          .then((json) => {
            if (pending !== request || get().linksCity !== city) return {};
            if (json?.st !== false && json?.page)
              get().setLinks(json.page, city);
            return get().links;
          })
          .finally(() => {
            if (pending === request) pending = undefined;
          });
        pending = request;
        return request;
      },
    };
  };
}
