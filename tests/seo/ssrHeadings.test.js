import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mediaState = vi.hoisted(() => ({ isMobile: false }));
const router = vi.hoisted(() => ({ asPath: '/togliatti/akcii/zhakombo', push: vi.fn() }));

vi.mock('next/router', () => ({ useRouter: () => router }));
vi.mock('next/head', () => ({ default: ({ children }) => children }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@mui/material/useMediaQuery', () => ({
  default: () => mediaState.isMobile,
}));
vi.mock('@/modules/home/cardItem/modalCardItemPC', () => ({ default: () => null }));
vi.mock('@/modules/home/cardItem/modal_item_PC', () => ({ default: () => null }));
vi.mock('@/modules/home/cardItem/modalCardItemMobile', () => ({ default: () => null }));
vi.mock('@/modules/home/cardItem/modal_item_Mobile', () => ({ default: () => null }));

import AkciiPage from '@/modules/akcii/page';
import AboutPage from '@/modules/about/aboutPage';
import { useCartStore, useHomeStore } from '@/components/store';

function extractTagTexts(html, tag) {
  const regex = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  return [...html.matchAll(regex)].map((match) =>
    match[1].replace(/<[^>]+>/g, '').trim()
  );
}

const zhakomboBanner = {
  id: 101,
  link: 'zhakombo',
  name: 'ЖАКОМБО',
  title: 'ЖАКОМБО: Пепперони + Сырная + Ветчина и сыр',
  seo_title: 'Акция ЖАКОМБО',
  seo_desc: 'Три большие пиццы по промокоду',
  img: 'banner_zhakombo',
  is_active: 1,
  is_active_actii: 1,
  text: '<p>Три большие пиццы всего за 1887 ₽!</p>',
  info: {
    name: 'ЖАКОМБО',
    promo_action: 3,
    items_on_price: [
      { id: 11, price: 659 },
      { id: 12, price: 629 },
    ],
  },
};

const vkusnoBanner = {
  id: 102,
  link: 'vkusno',
  name: 'ВКУСНО',
  title: 'ВКУСНО: ролл в подарок',
  img: 'banner_vkusno',
  is_active: 1,
  is_active_actii: 1,
  text: '<p>Подарок к заказу</p>',
  info: {
    name: 'ВКУСНО',
    promo_action: 2,
    items_add: [{ item_id: 21, price: 0 }],
  },
};

describe('SSR-заголовки H1/H2 для акций и страницы О нас', () => {
  beforeEach(() => {
    mediaState.isMobile = false;
    router.asPath = '/togliatti/akcii/zhakombo';
    useHomeStore.setState({ pageBanner: null, bannerList: [], bannersCity: '' });
    useCartStore.setState({ allItems: [] });
  });

  it.each([
    ['desktop/tablet', false],
    ['mobile', true],
  ])(
    'рендерит непустой H1 и описание на странице одной акции (%s) при пустом клиентском сторе',
    (_mode, isMobile) => {
      mediaState.isMobile = isMobile;

      const html = renderToStaticMarkup(
        React.createElement(AkciiPage, {
          page: {
            title: 'Акции',
            description: 'Все акции',
            is_one_actia: true,
          },
          banner: zhakomboBanner,
        })
      );

      expect(extractTagTexts(html, 'h1')).toEqual([
        'ЖАКОМБО: Пепперони + Сырная + Ветчина и сыр',
      ]);
      expect(extractTagTexts(html, 'h2')).toEqual(['Состав']);
      expect(html).toContain('Три большие пиццы всего за 1887 ₽!');
      expect(html).not.toContain('<h1></h1>');
    }
  );

  it('не показывает устаревший H1 предыдущей акции из стора при переходе на другую акцию', () => {
    useHomeStore.setState({ pageBanner: vkusnoBanner });

    const html = renderToStaticMarkup(
      React.createElement(AkciiPage, {
        page: { title: 'Акции', description: 'Все акции', is_one_actia: true },
        banner: zhakomboBanner,
      })
    );

    expect(extractTagTexts(html, 'h1')).toEqual([
      'ЖАКОМБО: Пепперони + Сырная + Ветчина и сыр',
    ]);
  });

  it.each([
    ['desktop/tablet', false],
    ['mobile', true],
  ])(
    'рендерит ровно один H1 на странице списка акций (%s), а карточки выводит в H2',
    (_mode, isMobile) => {
      mediaState.isMobile = isMobile;
      router.asPath = '/togliatti/akcii';

      const html = renderToStaticMarkup(
        React.createElement(AkciiPage, {
          page: { title: 'Акции Тольятти', description: 'Список акций' },
          initialBanners: [zhakomboBanner, vkusnoBanner],
        })
      );

      expect(extractTagTexts(html, 'h1')).toEqual(['Выгодные предложения']);
      expect(extractTagTexts(html, 'h2')).toEqual([
        'ЖАКОМБО: Пепперони + Сырная + Ветчина и сыр',
        'ВКУСНО: ролл в подарок',
      ]);
      expect(extractTagTexts(html, 'h3')).toEqual(['Состав', 'Состав']);
    }
  );

  it('рендерит H1 «О нас» в серверном HTML страницы /about', () => {
    router.asPath = '/samara/about';

    const html = renderToStaticMarkup(
      React.createElement(AboutPage, {
        page: { title: 'О компании Жако', description: 'О сети кафе Жако' },
        cityName: 'samara',
      })
    );

    expect(extractTagTexts(html, 'h1')).toEqual(['О нас']);
    expect(html).toContain('Жако — сеть кафе с доставкой превосходной еды и оптимизма.');
  });
});
