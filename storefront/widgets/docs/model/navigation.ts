export const reminder = 'pamiatka_po_sohraneniiu_zdorovia';
export const storage = 'sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud';

export const titles = {
  about: 'О компании',
  jobs: 'Вакансии',
  'publichnaya-oferta': 'Публичная оферта',
  'politika-konfidencialnosti': 'Политика конфиденциальности',
  instpayorders: 'Правила оплаты',
  legal: 'Согласие на обработку персональных данных',
  'politika-legal': 'Политика в отношении обработки метрических данных',
  allergens: 'Калорийность, состав, БЖУ',
  [reminder]: 'Памятка по сохранению здоровья',
  [storage]: 'Сроки годности и условия хранения готовых блюд',
  'company-details': 'Реквизиты',
  dostavka: 'Доставка',
  muzyka_v_kafe: 'Как работает музыка в кафе',
  beskontaktnyy_dostup: 'Бесконтактный доступ в уборную',
  poluchateli_pd: 'Получатели персональных данных',
};

export type DocumentKey = keyof typeof titles;
export const menu = Object.keys(titles) as DocumentKey[];
export const mobileMenu = menu.slice(0, menu.indexOf(storage) + 1);
export const breadcrumbs: DocumentKey[] = [
  'publichnaya-oferta',
  'company-details',
  'politika-konfidencialnosti',
  'instpayorders',
  'legal',
  'allergens',
  reminder,
  storage,
];
