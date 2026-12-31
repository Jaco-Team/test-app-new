import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mediaState = vi.hoisted(() => ({ isMobile: false }));
const router = vi.hoisted(() => ({
  asPath: '/togliatti/akcii/zhakombo',
  push: vi.fn(),
}));

vi.mock('next/router', () => ({ useRouter: () => router }));
vi.mock('next/head', () => ({
  default: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('@/site/widgets/footer/ui/Footer', () => ({ default: () => null }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@mui/material/useMediaQuery', () => ({
  default: () => mediaState.isMobile,
}));

import AkciiPage from '@/site/pages/promotions/ui/PromotionsPage';
import AboutPage from '@/pages/[city]/about';
import { useCartStore, useHomeStore } from '@/site/entities/session';

function extractTagTexts(html: string, tag: string) {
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
    useHomeStore.setState({
      pageBanner: null,
      bannerList: [],
      bannersCity: '',
    });
    useCartStore.setState({ allItems: [] });
  });

  it.each(['samara', 'togliatti'])(
    'берёт описание акции из баннера города %s, даже если в сторе другой город',
    (city) => {
      const cityId = city === 'samara' ? 2 : 1;
      const link = 's_dnem_rozhdeniia';
      const banner = {
        ...zhakomboBanner,
        link,
        city_id: cityId,
        seo_desc: 'Из CMS ' + city,
      };
      router.asPath = '/' + city + '/akcii/' + link;
      useHomeStore.setState({
        pageBanner: {
          ...banner,
          city_id: 3 - cityId,
          seo_desc: 'Другой город',
        },
      });
      const html = renderToStaticMarkup(
        React.createElement(AkciiPage, {
          city,
          page: { description: 'Общее описание', is_one_actia: true },
          banner,
        })
      );
      expect(html).toContain(
        'name="description" content="Из CMS ' + city + '"'
      );
      expect(html).toContain(
        'property="og:description" content="Из CMS ' + city + '"'
      );
      expect(html).not.toContain('Другой город');
    }
  );

  it.each([
    ['desktop/tablet', false],
    ['mobile', true],
  ])(
    'рендерит непустой H1 и описание на странице одной акции (%s) при пустом клиентском сторе',
    (_mode, isMobile) => {
      mediaState.isMobile = isMobile;

      const html = renderToStaticMarkup(
        React.createElement(AkciiPage, {
          city: 'togliatti',
          page: {
            title: 'Акции',
            page_h: 'Заголовок списка акций',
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
        city: 'togliatti',
        page: { title: 'Акции', description: 'Все акции', is_one_actia: true },
        banner: zhakomboBanner,
      })
    );

    expect(extractTagTexts(html, 'h1')).toEqual([
      'ЖАКОМБО: Пепперони + Сырная + Ветчина и сыр',
    ]);
  });

  it.each([
    ['samara', false, 'Акции и скидки в Самаре'],
    ['togliatti', true, 'Акции в Тольятти'],
  ])(
    'использует page_h в списке акций %s, а карточки выводит в H2',
    (city, isMobile, heading) => {
      mediaState.isMobile = isMobile;
      router.asPath = `/${city}/akcii`;

      const html = renderToStaticMarkup(
        React.createElement(AkciiPage, {
          page: {
            title: 'Акции',
            description: 'Список акций',
            page_h: ` ${heading} `,
          },
          city,
          initialBanners: [
            { ...zhakomboBanner, link: 'ZHAKOMBO' },
            vkusnoBanner,
          ],
        })
      );

      expect(extractTagTexts(html, 'h1')).toEqual([heading]);
      expect(html).toContain(`href="/${city}/akcii/zhakombo"`);
      expect(extractTagTexts(html, 'h2')).toEqual([
        'ЖАКОМБО: Пепперони + Сырная + Ветчина и сыр',
        'ВКУСНО: ролл в подарок',
      ]);
      expect(extractTagTexts(html, 'h3')).toEqual(['Состав', 'Состав']);
    }
  );

  it('сохраняет непустой H1 списка акций при пустом page_h', () => {
    const html = renderToStaticMarkup(
      React.createElement(AkciiPage, {
        city: 'samara',
        page: { page_h: '   ' },
      })
    );
    expect(extractTagTexts(html, 'h1')).toEqual(['Выгодные предложения']);
  });

  it('оставляет H1 «О нас», если у страницы нет page_h', () => {
    router.asPath = '/samara/about';

    const html = renderToStaticMarkup(
      React.createElement(AboutPage, {
        data1: {
          city: 'samara',
          page: { title: 'О компании Жако', description: 'О сети кафе Жако' },
        },
      })
    );

    expect(extractTagTexts(html, 'h1')).toEqual(['О нас']);
    expect(html.match(/id="tag[1-8]"/g)).toHaveLength(8);
    expect(html).toContain(
      'Жако — сеть кафе с доставкой превосходной еды и оптимизма.'
    );
  });
});
