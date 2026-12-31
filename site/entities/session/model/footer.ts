import { api } from '@/site/shared/api/client';
import type { StateCreator } from 'zustand';
import type { FooterLinks } from './contracts';

export interface FooterState {
  links: FooterLinks;
  linksCity: string;
  linksLoadedAt: number;
  setLinks(links: FooterLinks, city?: string): void;
  getData(this_module: 'contacts', city: string): Promise<FooterLinks>;
}

const FOOTER_CACHE_TTL_MS = 30000;
let footerInFlightPromise: Promise<FooterLinks> | null = null;
let footerInFlightKey = '';

export function createFooterModel(): StateCreator<FooterState> {
  return (set, get) => ({
    links: {},
    linksCity: '',
    linksLoadedAt: 0,

    setLinks: (links, city = '') => {
      if (!links || typeof links !== 'object' || Array.isArray(links)) {
        return;
      }

      set({
        links,
        linksCity: city || get().linksCity,
        linksLoadedAt: Date.now(),
      });
    },

    getData: async (this_module, city) => {
      if (!city) {
        return get().links;
      }

      const { links, linksCity, linksLoadedAt } = get();
      const hasLinks = Boolean(
        links && typeof links === 'object' && Object.keys(links).length > 0
      );
      const now = Date.now();
      const requestKey = String(city);

      if (
        hasLinks &&
        linksCity === city &&
        now - Number(linksLoadedAt || 0) < FOOTER_CACHE_TTL_MS
      ) {
        return links;
      }

      if (footerInFlightPromise && footerInFlightKey === requestKey) {
        return footerInFlightPromise;
      }

      const data = {
        type: 'get_page_info' as const,
        city_id: city,
        page: 'info' as const,
      };

      footerInFlightKey = requestKey;

      footerInFlightPromise = api(this_module, data)
        .then((json) => {
          if (
            json?.st === false ||
            !json?.page ||
            typeof json.page !== 'object'
          ) {
            return get().links;
          }

          set({
            links: json.page,
            linksCity: city,
            linksLoadedAt: Date.now(),
          });

          return json.page;
        })
        .finally(() => {
          if (footerInFlightKey === requestKey) {
            footerInFlightPromise = null;
            footerInFlightKey = '';
          }
        });

      return footerInFlightPromise;
    },
  });
}
