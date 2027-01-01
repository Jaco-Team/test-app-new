import { cityPageStatus } from '../api/cityPageResponse';

type CityPageData = {
  st?: boolean;
  page?: {
    content?: string;
    link_vk?: string;
    category_id?: string | number;
  } | null;
};
export function normalizeCityPageSlug(value: unknown) {
  const candidate = Array.isArray(value) ? value[0] : value;
  const slug = String(candidate ?? '')
    .trim()
    .toLowerCase();

  if (
    ['null', 'undefined', 'nan'].includes(slug) ||
    !/^[a-z0-9][a-z0-9_-]{0,190}$/.test(slug)
  ) {
    return '';
  }

  return slug;
}

export function cityPageIsCatalogCategory(data: CityPageData, slug: string) {
  if (!data?.page) return false;

  const categoryId = Number.parseInt(String(data.page.category_id), 10);

  return categoryId > 0 || slug === 'rolly';
}

export async function resolveCityPage<T extends CityPageData>({
  city,
  slug,
  loadPage,
}: {
  city: string;
  slug: string;
  loadPage: (city: string, slug: string) => Promise<T>;
}) {
  // API использует info для данных подвала, а не для CMS-страницы.
  if (slug === 'info') return { type: 'notFound' };

  const data = await loadPage(city, slug);

  const status = cityPageStatus(data);
  if (status !== 'available') return { type: status };

  if (cityPageIsCatalogCategory(data, slug)) {
    return {
      type: 'redirect',
      destination: `/${city}/menu/${slug}`,
      permanent: true,
    };
  }

  if (data?.page) {
    return { type: 'text', data };
  }

  return { type: 'notFound' };
}

export { getCityTextPagePresentation } from '@/storefront/shared/routing/cityTextPage';

export function rewriteCityRelativeLinks(
  content: string | null | undefined,
  city: string
) {
  if (typeof content !== 'string') return '';

  return content.replace(
    /(<a\b[^>]*?\s+href\s*=\s*)(["'])(\/[^"']*)\2/gi,
    (link, prefix, quote, href) => {
      // Внешние ссылки и явный выбор города уже имеют готовый адрес.
      if (
        /^\/\//.test(href) ||
        /^\/(samara|togliatti)(?:[/?#]|$)/i.test(href)
      ) {
        return link;
      }

      return `${prefix}${quote}/${city}${href}${quote}`;
    }
  );
}
