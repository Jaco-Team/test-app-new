import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import pages from './pages.json';
import article from './health-reminder.html?raw';

export const reminder = 'pamiatka_po_sohraneniiu_zdorovia';
const storage = 'sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud';

export const titles = {
  about: 'О компании',
  jobs: 'Вакансии',
  'publichnaya-oferta': 'Публичная оферта',
  'politika-konfidencialnosti': 'Политика конфиденциальности',
  instpayorders: 'Правила оплаты',
  legal: 'Согласие на обработку персональных данных',
  'politika-legal': 'Политика в отношении обработки метрических данных',
  [allergensUrl]: 'Калорийность, состав, БЖУ',
  [reminder]: 'Памятка по сохранению здоровья',
  [storage]: 'Сроки годности и условия хранения готовых блюд',
  'company-details': 'Реквизиты',
  dostavka: 'Доставка',
  muzyka_v_kafe: 'Как работает музыка в кафе',
  beskontaktnyy_dostup: 'Бесконтактный доступ в уборную',
  poluchateli_pd: 'Получатели персональных данных',
};

export const menu = Object.keys(titles);
export const mobileMenu = menu.slice(0, menu.indexOf(storage) + 1);
export const breadcrumbs = [
  'publichnaya-oferta',
  'company-details',
  'politika-konfidencialnosti',
  'instpayorders',
  'legal',
  allergensUrl,
  reminder,
  storage,
];

export const citySlug = (city: string) => ['Самара', 'samara'].includes(city) ? 'samara' : 'togliatti';

export function isDocumentPage(slug: string): boolean {
  return slug === 'document' || slug === '404' || Object.hasOwn(pages.togliatti, slug);
}

// Публичные страницы jacofood.ru, обработанные utils/sanitizeHtml.js при выгрузке.
// Одинаковые для двух городов тексты храним в одном экземпляре.
export function getDocument(city: string, slug: string) {
  if (slug === '404') return { page_h: 'Страница не найдена', content: '' };
  if (!Object.hasOwn(pages.togliatti, slug)) return;
  const key = slug as keyof typeof pages.togliatti;
  const page = { ...pages.togliatti[key], ...pages[citySlug(city)][key] };
  return { ...page, content: 'content' in page ? page.content : article };
}
