import pages from './pages.json';
import article from './health-reminder.html?raw';

export { reminder } from '@/storefront/widgets/docs/model/navigation';

export const citySlug = (city: string) =>
  ['Самара', 'samara'].includes(city) ? 'samara' : 'togliatti';

export function isDocumentPage(slug: string): boolean {
  return (
    slug === 'document' ||
    slug === '404' ||
    Object.hasOwn(pages.togliatti, slug)
  );
}

// Публичные страницы jacofood.ru, обработанные site/shared/lib/sanitizeHtml.ts при выгрузке.
// Одинаковые для двух городов тексты храним в одном экземпляре.
export function getDocument(city: string, slug: string) {
  if (slug === '404') return { page_h: 'Страница не найдена', content: '' };
  if (!Object.hasOwn(pages.togliatti, slug)) return;
  const key = slug as keyof typeof pages.togliatti;
  const page = { ...pages.togliatti[key], ...pages[citySlug(city)][key] };
  return { ...page, content: 'content' in page ? page.content : article };
}
