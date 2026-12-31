interface Entry {
  name?: string;
  link?: string;
}

interface Category extends Entry {
  parent_cat?: Category[];
  items?: Entry[];
}

interface Banner extends Entry {
  title?: string;
  is_active_actii?: number | string;
}

interface Source {
  pages?: Entry[];
  category?: Category[];
  promotions?: Banner[];
}

export interface SitemapLink {
  name: string;
  link: string;
}

export interface SitemapCategory extends SitemapLink {
  children: SitemapCategory[];
  items: SitemapLink[];
}

function cleanLink(value?: string) {
  return String(value ?? '')
    .trim()
    .split(/[?#]/)[0]
    .replace(/^\/+|\/+$/g, '')
    .replace(/_+$/, '');
}

function normalizePages(entries: Entry[]) {
  const pages = new Map<string, SitemapLink>();
  let menuByName = '';
  let menuByLink = '';
  for (const entry of entries) {
    const link = cleanLink(entry?.link);
    if (!link) continue;
    const name = String(entry.name ?? '').trim();
    const label = name.toLowerCase();
    const path = link.toLowerCase();
    if (label === 'меню') menuByName ||= link;
    if (path.startsWith('menu')) menuByLink ||= link;
    if (
      label === 'меню' ||
      path.startsWith('menu') ||
      label === 'акции' ||
      path === 'akcii'
    )
      continue;
    // У старого адреса /rolly постоянное перенаправление на /menu/rolly.
    const destination = link === 'rolly' ? 'menu/rolly' : link;
    if (!pages.has(link))
      pages.set(link, { link: destination, name: name || link });
  }
  return {
    pages: Array.from(pages.values()),
    menuLink: menuByName || menuByLink || 'menu',
  };
}

function normalizePromotions(banners: Banner[]) {
  const promotions = new Map<string, SitemapLink>();
  for (const banner of banners) {
    if (Number(banner?.is_active_actii) !== 1) continue;
    const link = cleanLink(banner.link || banner.name)
      .split('/')
      .pop()
      ?.toLowerCase();
    if (!link || promotions.has(link)) continue;
    promotions.set(link, { link, name: banner.title || banner.name || link });
  }
  return Array.from(promotions.values());
}

function normalizeCategories(entries: Category[]): SitemapCategory[] {
  return entries.filter(Boolean).map((entry) => {
    const link = cleanLink(entry.link);
    const children = Array.isArray(entry.parent_cat)
      ? normalizeCategories(entry.parent_cat)
      : [];
    // В родительской категории API повторяет товары подкатегорий.
    const items =
      !children.length && Array.isArray(entry.items)
        ? entry.items.flatMap((item) =>
            item?.link
              ? [{ link: item.link, name: item.name || item.link }]
              : []
          )
        : [];
    return { link, name: entry.name || link, children, items };
  });
}

export function normalizeSitemap({ pages, category, promotions }: Source) {
  return {
    ...normalizePages(Array.isArray(pages) ? pages : []),
    category: normalizeCategories(Array.isArray(category) ? category : []),
    promotions: normalizePromotions(
      Array.isArray(promotions) ? promotions : []
    ),
  };
}
