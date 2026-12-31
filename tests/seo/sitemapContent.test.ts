import type { Banner } from '@/site/entities/session/model/contracts';
import { ssrContext, type PageApi } from './ssrContext';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { assert, describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ asPath: '/' }));
const api = vi.hoisted(() => vi.fn<PageApi>());
vi.mock('next/router', () => ({ useRouter: () => router }));
vi.mock('next/head', () => ({
  default: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('@/site/shared/api/client', () => ({ api }));
vi.mock('@/site/widgets/footer/ui/Footer', () => ({ default: () => null }));

import Sitemap, { getServerSideProps } from '@/pages/[city]/sitemap/index';

async function render(
  city: string,
  sitemap: Record<string, unknown>,
  banners: Banner[] | null,
  heading?: string
) {
  router.asPath = `/${city}/sitemap`;
  api.mockImplementation(async (_module, request) => {
    expect(request.city_id).toBe(city);
    if (request.type === 'get_sitemap') return sitemap;
    if (request.type === 'get_banners') return { banners };
    if (request.type === 'get_page_info' && request.page === 'sitemap')
      return {
        page: {
          title: 'Карта Жако',
          description: 'Ссылки сайта',
          page_h: heading,
        },
      };
    return {};
  });
  const result = await getServerSideProps(ssrContext({ query: { city } }));
  assert.isDefined(result.props);
  const html = renderToStaticMarkup(React.createElement(Sitemap, result.props));
  const links = Array.from(
    html.matchAll(/<a\b[^>]*href="([^"]+)"/g),
    (match) => match[1]
  );
  return { html, links, props: result.props };
}

describe('Серверная карта сайта', () => {
  it.each([
    ['samara', 'Разделы сайта в Самаре'],
    ['togliatti', 'Разделы сайта в Тольятти'],
  ])(
    'выводит заголовок из CMS и общее дерево страниц, акций и меню в %s',
    async (city, heading) => {
      const { html, links, props } = await render(
        city,
        {
          pages: [
            { name: 'Адреса', link: '/contacts_/?first=1' },
            { name: 'Дубль', link: 'contacts' },
            { name: 'Меню', link: '/menu/' },
            { name: 'Акции', link: 'akcii' },
          ],
          category: [
            {
              name: 'Роллы',
              link: 'rolly',
              items: [{ link: 'ignored' }],
              parent_cat: [
                {
                  name: 'Сеты',
                  link: '/sety/',
                  items: [{ name: 'Сет', link: 'Set&A' }],
                },
              ],
            },
            { name: 'Пицца', link: 'pizza', items: [{ link: 'Pizza' }] },
          ],
        },
        [
          {
            is_active_actii: '1',
            title: 'Спецпредложение',
            link: '/akcii/SALE_/',
            text: 'Полный текст',
          },
          { is_active_actii: 1, name: 'Дубль', link: 'sale' },
          { is_active_actii: 0, name: 'Скрытая акция', link: 'hidden' },
        ],
        ` ${heading} `
      );
      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(html).toContain(`>${heading}</h1>`);
      expect(html).toContain('<title>Карта Жако</title>');
      expect(html).toContain(
        `rel="canonical" href="https://jacofood.ru/${city}/sitemap"`
      );
      expect(html).toContain('Спецпредложение');
      expect(JSON.stringify(props)).not.toContain('Полный текст');
      expect(links).toEqual(
        [
          '',
          '/contacts',
          '/akcii',
          '/akcii/sale',
          '/menu',
          '/menu/rolly',
          '/menu/sety',
          '?item=Set%26A',
          '/menu/pizza',
          '?item=Pizza',
        ].map((path) => '/' + city + path)
      );
    }
  );

  it('оставляет корневые ссылки без пустых списков при неполном ответе API', async () => {
    const { links, html } = await render(
      'samara',
      { pages: [null, { link: null }], category: null },
      null
    );
    expect(html).toContain('>Карта сайта</h1>');
    expect(links).toEqual(['/samara', '/samara/akcii', '/samara/menu']);
    expect(html).not.toContain('<ul');
  });
});
