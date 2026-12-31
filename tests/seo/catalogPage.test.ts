import type { NextRouter } from 'next/router';
import type { CatalogState } from '@/site/entities/session/model/catalog';
import type { Id, Product } from '@/site/entities/session/model/contracts';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/site/pages/catalog/ui/CatalogPage';

interface CatalogFixture extends Partial<CatalogState> {
  activePage?: string;
  allItems?: Product[];
  items?: { item_id: Id; count: Id }[];
}
type CatalogTest = {
  current: CatalogFixture;
  mobile: boolean;
  cta: string;
  router: Partial<Pick<NextRouter, 'pathname' | 'asPath' | 'query'>>;
};

const state = vi.hoisted<CatalogTest>(() => ({
  current: {},
  mobile: false,
  cta: 'control',
  router: {},
}));
vi.mock('next/router', () => ({ useRouter: () => state.router }));
vi.mock('next/head', () => ({
  default: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('@/site/shared/lib/useHomeMobileLayout', () => ({
  useHomeMobileLayout: () => state.mobile,
}));
vi.mock('yandex-metrica-ab-react', () => ({
  useFlagContext: () => ({ ready: true, value: state.cta }),
}));
vi.mock('@/site/entities/session', () => {
  const select = <T>(selector: (store: CatalogFixture) => T) =>
    selector(state.current);
  return {
    useCartStore: select,
    useCitiesStore: select,
    useHeaderStoreNew: select,
    useHomeStore: select,
  };
});

const groups = [
  {
    id: '4',
    name: 'Сеты',
    main_id: 1,
    main_link: 'rolly',
    link: 'sety',
    items: [
      {
        id: 8,
        cat_id: 4,
        name: 'Морской сет',
        link: 'sea',
        price: 1800,
        img_app: 'sea',
        marc_desc: 'Из четырёх роллов',
        tmp_desc: 'Состав',
        weight: 1122,
        count_part_new: '4 ролла',
        count_part: 32,
        tags: ['14'],
        is_hit: 1,
      },
    ],
  },
  {
    id: 14,
    name: 'Пицца',
    main_id: 14,
    link: 'pizza',
    items: [
      {
        id: 12,
        cat_id: 14,
        name: 'Пепперони',
        link: 'pepperoni',
        price: 659,
        img_app: 'pepperoni',
        size_pizza: 35,
        weight: 640,
      },
    ],
  },
];

function render(initialCatalog = groups) {
  return renderToStaticMarkup(
    React.createElement(HomePage, {
      page: {
        page_h: 'Меню Самары',
        title: 'Доставка блюд',
        description: 'Меню на сегодня',
        content: '<p>Из нашей кухни</p>',
      },
      city: 'samara',
      showCategoryH2: true,
      initialCatalog,
    })
  );
}

describe('каталог до гидратации', () => {
  beforeEach(() => {
    state.current = {
      activePage: 'home',
      category: [],
      CatsItems: [],
      items: [],
      allItems: [],
      all_tags: [],
      tag_filter: '',
      badge_filter: '',
      text_filter: '',
      bannerList: [],
    };
    state.router = {
      pathname: '/[city]',
      asPath: '/samara',
      query: { city: 'samara' },
    };
    state.mobile = false;
    state.cta = 'control';
  });

  it('выводит данные города, заголовки, карточки и приоритет первого фото без клиентского запроса', () => {
    const html = render();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html.match(/<h2\b/g)).toHaveLength(2);
    for (const text of [
      'Меню Самары',
      'Из нашей кухни',
      'Из четырёх роллов',
      '4 ролла',
      '32 шт.',
      '35 см',
      '659 ₽',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('id="cat4"');
    expect(html).toContain('name="sea"');
    expect(html).toContain('aria-label="Открыть Морской сет"');
    const images = html.match(/<img [^>]+>/g) ?? [];
    expect(images[0]).toContain('sea_585x585.jpg');
    expect(images[0]).toContain('loading="eager"');
    expect(images[0]).toContain('fetchPriority="high"');
    expect(images[1]).toContain('pepperoni_585x585.jpg');
    expect(images[1]).toContain('loading="lazy"');
  });

  it('сохраняет порядок SSR, пока пришли только категории верхнего уровня', () => {
    state.current.category = [{ id: 1 }, { id: 14 }, { id: 5 }];
    const html = render();
    expect(html.indexOf('id="cat4"')).toBeLessThan(html.indexOf('id="cat14"'));
    state.current.category = [{ id: 14 }, { id: 1, cats: [{ id: 4 }] }];
    const sorted = render();
    expect(sorted.indexOf('id="cat14"')).toBeLessThan(
      sorted.indexOf('id="cat4"')
    );
  });

  it('на странице категории оставляет только её товары и учитывает эксперимент кнопки', () => {
    state.router = {
      pathname: '/[city]/menu/[category]',
      asPath: '/samara/menu/pizza',
      query: { category: 'pizza' },
    };
    state.current.activePage = 'category';
    state.current.CatsItems = groups;
    state.cta = 'cta_text_price';
    const html = render();
    expect(html).toContain('В корзину за 659 ₽');
    expect(html).not.toContain('Морской сет');
    expect(html).toContain('id="cat14"');
  });

  it('на телефоне показывает ссылку категории, счётчик и фильтры', () => {
    state.mobile = true;
    state.router = {
      pathname: '/[city]/menu',
      asPath: '/samara/menu',
      query: {},
    };
    state.current.category = [
      { id: 1, link: 'rolly', name: 'Роллы', cats: [groups[0]] },
    ];
    state.current.items = [{ item_id: 8, count: '2' }];
    const html = render();
    expect(html).toContain('ContainerCardItemMobile');
    expect(html).toContain('href="/samara/menu/rolly"');
    expect(html).toContain('data-category-target="cat4"');
    expect(html).toContain('aria-label="Фильтры"');
    expect(html).toContain('aria-label="В корзине Морской сет">2</span>');
  });

  it('показывает доступный сброс вместо пустого списка при отсутствии совпадений', () => {
    state.current.tag_filter = 81;
    const html = render();
    expect(html).toContain('По этому фильтру блюд нет');
    expect(html).toContain('Сбросить фильтр');
    expect(html).not.toContain('Морской сет');
  });

  it('сопоставляет строковые теги товара с фильтрами категории и сохраняет их при выборе', () => {
    state.router = {
      pathname: '/[city]/menu/[category]',
      asPath: '/samara/menu/rolly',
      query: { category: 'rolly' },
    };
    state.current.activePage = 'category';
    state.current.tag_filter = 14;
    state.current.all_tags = [
      { id: '14', name: 'Погорячее' },
      { id: 45, name: 'Десерты' },
    ];
    const html = render();
    expect(html).toContain('Морской сет');
    expect(html).toContain('Сбросить фильтр Погорячее');
    expect(html).not.toContain('Десерты');
  });

  it('не переносит баннеры и цены из кеша другого города', () => {
    state.current.itemsCatCity = state.current.bannersCity = 'togliatti';
    state.current.CatsItems = groups.slice(1);
    state.current.bannerList = [
      { id: 1, title: 'В Тольятти', img: 'hero', is_active_home: 1 },
    ];
    const html = render(groups.slice(0, 1));
    expect(html).toContain('Морской сет');
    expect(html).not.toContain('Пепперони');
    expect(html).not.toContain('В Тольятти');
  });

  it('различает ожидание данных и подтверждённое пустое меню города', () => {
    expect(render([])).toContain('Загружаем меню');
    state.current.itemsCatCity = 'samara';
    state.current.itemsCatSource = 'api';
    expect(render([])).toContain('В этом городе пока нет доступных блюд');
  });

  it('оставляет только публичные баннеры с изображением и сохраняет оба размера обложки', () => {
    state.current.bannerList = [
      { id: 1, title: 'Для города', img: 'hero', is_active_home: '1' },
      { id: 2, title: 'Скрытый', img: 'hidden', is_active_home: 0 },
      { id: 3, title: 'Без обложки', img: 'null', is_active_home: '1' },
    ];
    const html = render();
    expect(html).toContain('aria-label="Для города"');
    expect(html).toContain('hero_3700x1000.webp');
    expect(html).toContain('hero_1000x500.webp');
    expect(html).not.toContain('Скрытый');
    expect(html).not.toContain('Без обложки');
  });
});
