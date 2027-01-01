import type { ReactNode } from 'react';
import * as site from '@/storefront/shared/ui/Icons';
import AcUnitRounded from '@mui/icons-material/AcUnitRounded';
import AirRounded from '@mui/icons-material/AirRounded';
import ArrowBackIosNew from '@mui/icons-material/ArrowBackIosNew';
import ArticleRounded from '@mui/icons-material/ArticleRounded';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import CleaningServicesRounded from '@mui/icons-material/CleaningServicesRounded';
import Close from '@mui/icons-material/Close';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import ExpandMore from '@mui/icons-material/ExpandMore';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import Money from '@mui/icons-material/Money';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import PlumbingRounded from '@mui/icons-material/PlumbingRounded';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';
import SoapRounded from '@mui/icons-material/SoapRounded';
import StarBorderRounded from '@mui/icons-material/StarBorderRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import WaterDamageRounded from '@mui/icons-material/WaterDamageRounded';
import feedback from '@/storefront/shared/ui/feedback/FeedbackIcons.module.scss';
import { QuantitySign } from '@/storefront/shared/ui/quantity-control/QuantitySign';

export const categories = {
  navigation: 'Меню и навигация',
  actions: 'Действия и подсказки',
  cart: 'Корзина и оплата',
  location: 'Адреса и карта',
  account: 'Профиль и вход',
  orders: 'Заказы и доставка',
  brand: 'Логотипы и соцсети',
  feedback: 'Отзывы и уборка',
  winter: 'Зимняя тема',
};

export const sources = ['Жако', 'MUI', 'Файлы', 'Storybook'] as const;
type Category = keyof typeof categories;
type Options = {
  keywords?: string;
  dark?: boolean;
  wide?: boolean;
  unused?: boolean;
};

export type IconEntry = Options & {
  category: Category;
  source: (typeof sources)[number];
  name: string;
  title: string;
  preview: ReactNode;
  copy: string;
};

// Учитываем вызовы в действующих модулях сайта и витрины, без комментариев и неиспользуемых импортов.
// Record требует описания каждого экспорта при изменении ui/Icons.tsx.
type SiteIcon = keyof typeof site;
type SiteDescription = [
  category: Category,
  title: string,
  options?: Options & { fill?: string },
];
const siteIcons: Record<SiteIcon, SiteDescription> = {
  BurgerIconMobile: [
    'navigation',
    'Открыть меню',
    { keywords: 'гамбургер бургер' },
  ],
  MenuIconMobile: ['navigation', 'Меню блюд', { keywords: 'каталог еда' }],
  Sale: ['navigation', 'Акции', { keywords: 'скидка распродажа процент' }],
  AboutIconMobile: ['navigation', 'О компании Жако'],
  JacoDocsIcon: ['navigation', 'Документы Жако'],
  ArrowDownHeaderPC: [
    'navigation',
    'Стрелка вниз в шапке',
    { keywords: 'раскрыть' },
  ],
  ArrowUpHeaderPC: [
    'navigation',
    'Стрелка вверх в шапке',
    { keywords: 'свернуть' },
  ],
  ArrowIcon: [
    'navigation',
    'Предыдущий баннер',
    { keywords: 'стрелка влево назад' },
  ],
  NextIcon: [
    'navigation',
    'Следующий баннер',
    { keywords: 'стрелка вправо вперед' },
  ],
  ArrowLeftMobile: ['navigation', 'Назад', { keywords: 'стрелка влево' }],
  ArrowRightMobile: ['navigation', 'Вперёд', { keywords: 'стрелка вправо' }],
  ArrowUp: [
    'navigation',
    'Наверх страницы',
    { dark: true, keywords: 'стрелка вверх' },
  ],
  IconArrowDown: [
    'navigation',
    'Развернуть текст',
    { keywords: 'стрелка вниз' },
  ],
  BurgerIconPC: [
    'navigation',
    'Меню компьютера',
    { unused: true, keywords: 'гамбургер бургер' },
  ],
  DocumentIconMobile: ['navigation', 'Документы', { unused: true }],
  VectorDownMobile: ['navigation', 'Стрелка вниз', { unused: true }],
  VerticalVector: ['navigation', 'Вертикальная стрелка', { unused: true }],

  FunnelOutline: ['actions', 'Фильтр блюд', { keywords: 'воронка каталог' }],
  IconInfo: [
    'actions',
    'Пищевая ценность',
    { keywords: 'информация состав КБЖУ БЖУ', fill: '#DD1A32' },
  ],
  IconInfoWhiteMobile: [
    'actions',
    'Сведения о блюде',
    { keywords: 'информация состав КБЖУ БЖУ' },
  ],
  IconClose: ['actions', 'Закрыть окно', { keywords: 'крестик' }],
  Close: [
    'actions',
    'Закрыть на тёмном фоне',
    { dark: true, keywords: 'крестик' },
  ],
  Check: ['actions', 'Галочка', { keywords: 'успех проверка готово' }],
  EditPencilMobile: [
    'actions',
    'Редактировать',
    { keywords: 'карандаш изменить' },
  ],
  Search: ['actions', 'Поиск', { unused: true, keywords: 'лупа' }],
  LoupeMobile: ['actions', 'Лупа', { unused: true, keywords: 'поиск' }],
  Filter: ['actions', 'Фильтр', { unused: true }],
  IconInfoWhite: [
    'actions',
    'Светлая подсказка',
    { unused: true, dark: true, keywords: 'информация' },
  ],
  IconInfoRed: [
    'actions',
    'Красная подсказка',
    { unused: true, keywords: 'информация' },
  ],
  CloseIcon: ['actions', 'Закрыть', { unused: true, keywords: 'крестик' }],

  BasketIconNew: ['cart', 'Корзина в шапке', { dark: true }],
  BasketIconMobile: ['cart', 'Корзина в меню'],
  BasketFooterMobile: ['cart', 'Корзина внизу страницы', { dark: true }],
  ArrowDownBasketModalPC: [
    'cart',
    'Раскрыть список',
    { keywords: 'стрелка вниз' },
  ],
  ArrowDownCartMobile: [
    'cart',
    'Раскрыть на телефоне',
    { keywords: 'стрелка вниз' },
  ],
  TimeBasketModalPC: ['cart', 'Время получения', { keywords: 'часы' }],
  CardBasketModalPC: ['cart', 'Банковская карта', { keywords: 'оплата' }],
  MessageBasketModalPC: [
    'cart',
    'Комментарий к заказу',
    { keywords: 'сообщение' },
  ],
  BasketIcon: ['cart', 'Корзина', { unused: true, dark: true }],
  GroupCircleBasketModalPC: ['cart', 'Четыре точки', { unused: true }],
  IconRuble: ['cart', 'Рубль', { unused: true, keywords: 'цена деньги ₽' }],

  MapContactsMobile: [
    'location',
    'Выбор города',
    { keywords: 'контакты карта' },
  ],
  LocationHeaderIcon: [
    'location',
    'Адреса в шапке',
    { keywords: 'контакты метка' },
  ],
  LocationIconMobile: [
    'location',
    'Адреса в меню',
    { keywords: 'контакты метка' },
  ],
  MapPointIcon: ['location', 'Точка на карте', { keywords: 'контакты метка' }],
  LocationMapMobile: [
    'location',
    'Моё местоположение',
    { keywords: 'геолокация координаты' },
  ],
  VectorRightMobile: ['location', 'К адресу', { keywords: 'стрелка вправо' }],
  CityBasketModalPC: ['location', 'Город доставки', { keywords: 'корзина' }],
  HomeBasketModalPC: [
    'location',
    'Адрес доставки',
    { keywords: 'дом корзина', fill: '#DD1A32' },
  ],
  PointBasketModalPC: ['location', 'Точка самовывоза', { keywords: 'корзина' }],
  LocationCartMobile: [
    'location',
    'Пункт на карте',
    { keywords: 'самовывоз корзина' },
  ],
  HomeCartMobile: ['location', 'Дом на телефоне', { keywords: 'корзина' }],
  HomeModalAddrIcon: ['location', 'Дом в форме адреса'],
  PencilModalAddrIcon: [
    'location',
    'Изменить адрес',
    { keywords: 'карандаш редактировать' },
  ],
  CloseIconMin: ['location', 'Удалить адрес', { keywords: 'крестик закрыть' }],

  ProfileIconNew: [
    'account',
    'Личный кабинет',
    { keywords: 'пользователь аватар' },
  ],
  ProfileIconMobile: [
    'account',
    'Профиль в меню',
    { keywords: 'пользователь личный кабинет' },
  ],
  AccountMobileAddress: ['account', 'Адреса доставки'],
  AccountMobilePerson: ['account', 'Личные данные'],
  AccountMobileHistory: ['account', 'История заказов'],
  AccountMobilePromo: ['account', 'Промокоды и подарки'],
  LockMobile: ['account', 'Поле заблокировано', { keywords: 'замок' }],
  EyeShow_modalOrder: ['account', 'Показать пароль', { keywords: 'глаз код' }],
  EyeHide_modalOrder: ['account', 'Скрыть пароль', { keywords: 'глаз код' }],
  ClearAuthMobile: ['account', 'Очистить код', { keywords: 'крестик смс' }],
  CheckAuthMobile: [
    'account',
    'Подтверждение входа',
    { keywords: 'галочка успех' },
  ],
  VectorRightAuthMobile: [
    'account',
    'Продолжить вход',
    { dark: true, keywords: 'стрелка вправо' },
  ],
  ProfileIcon: [
    'account',
    'Профиль',
    { unused: true, keywords: 'аватар пользователь' },
  ],
  EyeShow: ['account', 'Открытый глаз', { unused: true, keywords: 'пароль' }],
  EyeHide: ['account', 'Закрытый глаз', { unused: true, keywords: 'пароль' }],
  CheckAccountColor: [
    'account',
    'Цвет профиля',
    { unused: true, keywords: 'галочка' },
  ],
  DoneAuthMobile: [
    'account',
    'Вход выполнен',
    { unused: true, dark: true, keywords: 'галочка' },
  ],

  SharpIcon: ['orders', 'Номер заказа', { keywords: 'решетка' }],
  CalendarIcon: ['orders', 'Дата заказа', { keywords: 'календарь' }],
  MyAddrLocationIcon: ['orders', 'Адрес заказа', { keywords: 'метка' }],
  TimeConfirm: ['orders', 'Время ожидания', { keywords: 'часы' }],
  Cloud: ['orders', 'Плохая погода', { dark: true, keywords: 'облако дождь' }],
  ReloadIcon: ['orders', 'В обработке', { keywords: 'обновить стрелка' }],
  CartModalOrderIcon: [
    'orders',
    'Заказ принят',
    { dark: true, keywords: 'корзина' },
  ],
  CookModalOrderIcon: [
    'orders',
    'Готовим',
    { dark: true, keywords: 'повар кухня' },
  ],
  DeliveryModalOrderIcon: [
    'orders',
    'Курьер в пути',
    { dark: true, fill: '#fff', keywords: 'машина доставка' },
  ],
  HomeModalOrderIcon: ['orders', 'Доставлено', { dark: true, keywords: 'дом' }],
  PicupModalOrderIcon: ['orders', 'Самовывоз', { dark: true }],
  StoreOrderMobileModal: [
    'orders',
    'Кафе выдачи',
    { keywords: 'самовывоз магазин' },
  ],
  AddrDotsModalOrderIcon: ['orders', 'Точки между адресами', { wide: true }],
  CheckIcon: ['orders', 'Заказ выполнен', { keywords: 'галочка' }],
  CheckOrderMobile: ['orders', 'Выполнен на телефоне', { keywords: 'галочка' }],
  CloseIcon_old: ['orders', 'Заказ отменён', { keywords: 'крестик' }],
  DeleteOrderMobile: [
    'orders',
    'Отменён на телефоне',
    { fill: '#cc0033', keywords: 'крестик' },
  ],
  VectorOrderMobile: ['orders', 'Стрелка заказа', { unused: true }],
  CalendarOrderMobile: ['orders', 'Календарь', { unused: true, fill: '#000' }],
  CookOrderMobile: ['orders', 'Приготовление', { unused: true }],
  EllipseOrderMobile: [
    'orders',
    'Индикатор',
    { unused: true, keywords: 'точка' },
  ],
  ErrorOrderMobile: ['orders', 'Ошибка', { unused: true }],
  CheckOrderMobileModal: [
    'orders',
    'Подтверждение',
    { unused: true, fill: '#64BD1F', keywords: 'галочка' },
  ],
  DeleteOrderMobileModal: [
    'orders',
    'Отмена',
    { unused: true, keywords: 'крестик' },
  ],
  VisibilityOffOrderMobileModal: [
    'orders',
    'Скрыть код',
    { unused: true, keywords: 'глаз' },
  ],

  SvgLogo: ['brand', 'Логотип Жако', { wide: true }],
  NewVKIcon: ['brand', 'ВКонтакте', { keywords: 'вк vk' }],
  TGIcon: ['brand', 'Телеграм', { keywords: 'telegram тг' }],
  OdnIcon: ['brand', 'Одноклассники', { keywords: 'ок' }],
  RutubeIcon: ['brand', 'Рутуб'],
  SvgLogoMobile: ['brand', 'Логотип на телефоне', { unused: true, wide: true }],
  VKIcon: ['brand', 'ВКонтакте', { unused: true, keywords: 'вк' }],
  VKIconButton: [
    'brand',
    'Вход через ВКонтакте',
    { unused: true, keywords: 'вк' },
  ],
  GoogleIcon: [
    'brand',
    'Вход через Google',
    { unused: true, keywords: 'гугл' },
  ],
  YaIcon: ['brand', 'Вход через Яндекс', { unused: true, keywords: 'yandex' }],
};

// Галерея показывает весь набор, а в буфер копирует только импорт нужного модуля.
const iconModules = import.meta.glob<Record<string, unknown>>(
  '@/storefront/shared/ui/icons/*.tsx',
  { eager: true }
);
const iconPaths = new Map<string, string>();
for (const [file, entries] of Object.entries(iconModules)) {
  const moduleName = file.slice(file.lastIndexOf('/') + 1, -4);
  for (const name of Object.keys(entries)) {
    iconPaths.set(name, '@/storefront/shared/ui/icons/' + moduleName);
  }
}

const jacoIcons: IconEntry[] = (Object.keys(siteIcons) as SiteIcon[]).map(
  (name) => {
    const [category, title, { fill, ...options } = {}] = siteIcons[name];
    const Icon = site[name];
    const path = iconPaths.get(name);
    if (!path) throw new Error('Не найден модуль для иконки ' + name);
    return {
      ...options,
      category,
      name,
      title,
      source: 'Жако',
      preview: fill ? <Icon fill={fill} /> : <Icon />,
      copy: `import { ${name} } from '${path}';`,
    };
  }
);

const muiIcons: Record<string, [typeof Close, Category, string]> = {
  KeyboardArrowDown: [
    KeyboardArrowDown,
    'navigation',
    'Стрелка вниз в списке городов',
  ],
  KeyboardArrowUp: [
    KeyboardArrowUp,
    'navigation',
    'Стрелка вверх в списке городов',
  ],
  ArrowBackIosNew: [ArrowBackIosNew, 'cart', 'Назад к выбору даты'],
  ExpandMore: [ExpandMore, 'cart', 'Развернуть подробности'],
  Money: [Money, 'cart', 'Наличные'],
  Close: [Close, 'feedback', 'Закрыть отзыв'],
  CheckCircleOutlined: [CheckCircleOutlined, 'feedback', 'Отзыв отправлен'],
  StarRounded: [StarRounded, 'feedback', 'Звезда оценки'],
  StarBorderRounded: [StarBorderRounded, 'feedback', 'Пустая звезда'],
  ChevronLeftRounded: [ChevronLeftRounded, 'feedback', 'Назад к оценке'],
  ArticleRounded: [ArticleRounded, 'feedback', 'Нет бумаги'],
  SoapRounded: [SoapRounded, 'feedback', 'Нет мыла'],
  CleaningServicesRounded: [
    CleaningServicesRounded,
    'feedback',
    'Нужна уборка',
  ],
  DeleteOutlineRounded: [
    DeleteOutlineRounded,
    'feedback',
    'Полная корзина для мусора',
  ],
  PlumbingRounded: [PlumbingRounded, 'feedback', 'Поломка сантехники'],
  WaterDamageRounded: [WaterDamageRounded, 'feedback', 'Засор'],
  AirRounded: [AirRounded, 'feedback', 'Запах'],
  MoreHorizRounded: [MoreHorizRounded, 'feedback', 'Другая причина'],
  AcUnitRounded: [AcUnitRounded, 'winter', 'Снежинка'],
  PlayArrowRounded: [PlayArrowRounded, 'winter', 'Запустить снегопад'],
  PauseRounded: [PauseRounded, 'winter', 'Пауза'],
  RestartAltRounded: [RestartAltRounded, 'winter', 'Начать заново'],
  CloseRounded: [CloseRounded, 'winter', 'Закрыть настройки снега'],
};

const materialIcons: IconEntry[] = Object.entries(muiIcons).map(
  ([name, [Icon, category, title]]) => ({
    category,
    name,
    title,
    source: 'MUI',
    preview: <Icon />,
    copy: 'import ' + name + "Icon from '@mui/icons-material/" + name + "';",
  })
);

function image(
  category: Category,
  title: string,
  path: string,
  wide = false
): IconEntry {
  return {
    category,
    title,
    wide,
    source: 'Файлы',
    name: path.substring(path.lastIndexOf('/') + 1),
    copy: path,
    preview: <img alt="" src={path} />,
  };
}

// Составные знаки собираются из тех же файлов и слоёв, что в CafeFeedbackFlow и рекомендациях.
const markParts = [
  'markAccent',
  'markMain',
  'markDot',
  'markSparkleLarge',
  'markSparkleSmall',
];
const markFiles = markParts.map(
  (part) =>
    '/cafe-feedback/' +
    part.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) +
    '.svg'
);
const smileys = [1, 2, 3, 4, 5].map((rating): IconEntry => {
  const name = 'smiley-' + rating;
  const paths = ['base', 'detail'].map(
    (layer) => '/cafe-feedback/' + name + '-' + layer + '.svg'
  );
  return {
    name,
    title: 'Оценка ' + rating + ' из 5',
    category: 'feedback',
    keywords: 'смайлик эмоция',
    source: 'Файлы',
    copy: paths.join('\n'),
    preview: (
      <span className={feedback.smiley}>
        {paths.map((path) => (
          <img alt="" key={path} src={path} />
        ))}
      </span>
    ),
  };
});
const addFiles = [
  '/recommendations/add-horizontal.svg',
  '/recommendations/add-vertical.svg',
];
const files: IconEntry[] = [
  image('brand', 'Логотип выбора города', '/Jaco-Logo-PC.png', true),
  image('brand', 'Запасной логотип', '/jaco-logo-mobile.png'),
  image('brand', 'Знак в окне города', '/Favicon_city.png'),
  image('brand', 'Знак на карте', '/Favikon.png'),
  image('brand', 'Ссылка в соцсетях', '/jaco-logo.png', true),
  image('brand', 'Значок вкладки', '/favicon.ico'),
  image('brand', 'Значок для iOS', '/apple-touch-icon.png'),
  image('brand', 'Android, 192 пикселя', '/android-chrome-192x192.png'),
  image('brand', 'Android, 256 пикселей', '/android-chrome-256x256.png'),
  image('brand', 'Логотип в отзывах', '/cafe-feedback/jaco-wordmark.svg', true),
  image('winter', 'Зимний логотип Жако', '/images/jaco-winter-logo.svg', true),
  image('cart', 'Добавлено на компьютере', '/recommendations/check-added.svg'),
  image(
    'cart',
    'Добавлено на телефоне',
    '/recommendations/check-added-mobile.svg'
  ),
  image('cart', 'Минус в рекомендациях', '/recommendations/subtract.svg'),
  {
    category: 'cart',
    name: 'add-horizontal + add-vertical',
    title: 'Плюс в рекомендациях',
    source: 'Файлы',
    copy: addFiles.join('\n'),
    preview: (
      <span className="ds-icons-plus">
        {addFiles.map((path) => (
          <img alt="" key={path} src={path} />
        ))}
      </span>
    ),
  },
  {
    category: 'feedback',
    name: 'cleanMark',
    title: 'Знак чистоты',
    source: 'Файлы',
    copy: markFiles.join('\n'),
    preview: (
      <span className={feedback.cleanMark}>
        {markFiles.map((path, index) => (
          <img
            key={path}
            src={path}
            alt=""
            className={feedback[markParts[index]]}
          />
        ))}
      </span>
    ),
  },
  ...smileys,
];

const quantityIcons: IconEntry[] = (['plus', 'minus'] as const).map((sign) => ({
  category: 'cart',
  title: sign === 'plus' ? 'Плюс количества' : 'Минус количества',
  name: 'QuantitySign (' + sign + ')',
  source: 'Storybook',
  preview: <QuantitySign sign={sign} />,
  copy: "import { QuantitySign } from '@/storefront/shared/ui/quantity-control/QuantitySign';",
}));

export const icons: IconEntry[] = [
  ...jacoIcons,
  ...materialIcons,
  ...files,
  ...quantityIcons,
];
