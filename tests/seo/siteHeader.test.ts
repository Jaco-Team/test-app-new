import type { Category } from '@/site/entities/session/model/contracts';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SiteHeader from '@/site/widgets/header/ui/SiteHeader';

interface HeaderFixture {
  activePage?: string;
  itemsOffDops?: { count: number; one_price: string }[];
  dopListCart?: { count: number; one_price: string }[];
  itemsCount?: number;
  itemsCatCity?: string;
  thisCity?: string;
  thisCityRu?: string;
  category?: Category[];
  checkPromo?: { st: boolean };
}
const data = vi.hoisted<{ current: HeaderFixture }>(() => ({ current: {} }));
vi.mock('next/router', () => ({
  useRouter: () => ({ pathname: '/[city]/contacts' }),
}));
vi.mock('@/site/entities/session', () => {
  const select = <T>(selector: (store: HeaderFixture) => T) =>
    selector(data.current);
  return {
    useCartStore: select,
    useCitiesStore: select,
    useFooterStore: select,
    useHeaderStoreNew: select,
    useHomeStore: select,
    useProfileStore: select,
  };
});

const categories = [
  { id: 8, name: 'Пицца', link: 'pizza' },
  { id: 1, name: 'Роллы', cats: [{ id: '4', name: 'Сеты', link: 'sety' }] },
];

function render(props: Partial<React.ComponentProps<typeof SiteHeader>> = {}) {
  return renderToStaticMarkup(
    React.createElement(SiteHeader, {
      city: 'samara',
      cityRu: 'Самара',
      catList: categories,
      mobile: false,
      ...props,
    })
  );
}

describe('общая шапка сайта до гидратации', () => {
  beforeEach(() => {
    data.current = {
      activePage: 'contacts',
      itemsOffDops: [],
      dopListCart: [],
      itemsCount: 0,
      itemsCatCity: 'togliatti',
      thisCity: 'togliatti',
      thisCityRu: 'Тольятти',
      category: [{ id: 5, name: 'Категория другого города', link: 'other' }],
    };
  });

  it('сохраняет ссылки на категории города, включая вложенные, и разметку раннего клика', () => {
    const html = render();
    expect(html).toContain('id="headerNew"');
    expect(html).toContain('сейчас Самара');
    expect(html).not.toContain('Тольятти');
    expect(html).not.toContain('Категория другого города');
    expect(html).toContain('href="/samara/akcii"');
    expect(html).toContain('href="/samara/contacts"');
    expect(html).toContain('mapHeaderPC active');
    expect(html).toContain('Войти в аккаунт');
    expect(html).toContain('Корзина пуста');
    for (const [slug, id] of [
      ['pizza', 8],
      ['sety', 4],
    ]) {
      const link = html.match(
        new RegExp(`<a [^>]*href="/samara/menu/${slug}"[^>]*>`)
      )?.[0];
      expect(link).toContain('data-home-category="samara"');
      expect(link).toContain(`data-category-target="cat${id}"`);
      expect(link).not.toContain('data-category-ready');
    }
  });

  it.each([null, undefined])(
    'оставляет меню доступным при отсутствии категорий на сервере (%s)',
    (catList) => {
      const html = render({ catList });
      expect(html).not.toContain('data-home-category');
      expect(html).toContain('href="/samara/akcii"');
      expect(html).toContain('aria-label="Документы"');
    }
  );

  it('использует данные профиля, цены товаров и добавок, затем итог с промокодом', () => {
    Object.assign(data.current, {
      activePage: 'zakazy',
      isAuth: 'auth',
      shortName: 'А',
      count_promo: 1,
      itemsCount: 3,
      itemsOffDops: [{ count: 2, one_price: '400' }],
      dopListCart: [{ count: 1, one_price: '20' }],
      allPrice: 740,
    });
    const html = render();
    expect(html).toContain('href="/samara/zakazy"');
    expect(html).toContain('profileHeaderPC active');
    expect(html).toContain('count_promo_order');
    expect(html).toContain('Корзина, количество 3, сумма 820 ₽');
    data.current.checkPromo = { st: true };
    expect(render()).toContain('Корзина, количество 3, сумма 740 ₽');
  });

  it('на телефоне использует кнопку выдвижного меню', () => {
    const html = render({ mobile: true });
    expect(html).toContain('class="headerMobile"');
    expect(html).toContain('aria-label="Открыть меню"');
    expect(html).not.toContain('id="headerNew"');
  });
});
