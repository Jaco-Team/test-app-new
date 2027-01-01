import { ssrContext, type PageApi } from './ssrContext';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { assert, describe, expect, it, vi } from 'vitest';
import CitySelectionPage, {
  getServerSideProps as loadStart,
} from '@/pages/index';
import CityPage, {
  getServerSideProps as loadText,
} from '@/pages/[city]/[page]';
import Contacts, {
  getServerSideProps as loadContacts,
} from '@/pages/[city]/contacts';
import About, { getServerSideProps as loadAbout } from '@/pages/[city]/about';
import CartPage from '@/site/pages/cart/ui/CartPage';
import { getServerSideProps as loadCart } from '@/pages/[city]/cart';
import { normalizeLocations } from '@/storefront/entities/contacts/model/normalizeLocations';

const api = vi.hoisted(() => vi.fn<PageApi>());
vi.mock('@/site/shared/api/client', () => ({ api }));
vi.mock('@/site/widgets/cart/ui/formOrder', () => ({ default: () => null }));
vi.mock('@/site/widgets/cart/ui/cartMenuMobile', () => ({
  default: () => null,
}));
vi.mock('@/site/widgets/cart/ui/CheckoutDialogs', () => ({
  default: () => null,
}));
vi.mock('@/site/widgets/footer/ui/Footer', () => ({ default: () => null }));
vi.mock('@/site/shared/api/serverHeaderCategories', () => ({
  loadHeaderCategories: async () => [],
}));
vi.mock('next/router', () => ({
  useRouter: () => ({ asPath: '/samara/contacts' }),
}));
vi.mock('next/head', () => ({
  default: ({ children }: React.PropsWithChildren) => children,
}));

function context(page: string) {
  const params = { city: 'samara', page };
  return ssrContext({ params });
}

const cafe = {
  addr: 'Тестовая 1',
  phone: '8 (000) 000-00-00',
  xy_point: { latitude: '53.22', longitude: '50.13' },
};

describe('страницы с общими компонентами Storybook', () => {
  it.each(['samara', 'togliatti'])(
    'использует собственные метаданные корзины /%s/cart',
    async (city) => {
      api.mockClear();
      const page = { title: 'Корзина Жако', description: 'Ваш заказ' };
      api
        .mockResolvedValueOnce({ page, all_items: [{ id: 1 }] })
        .mockResolvedValueOnce({ page: { phone: '123' } });
      const req = context('cart');
      req.query.city = city;
      const { props } = await loadCart(req);
      assert.isDefined(props);
      expect(api).toHaveBeenNthCalledWith(1, 'contacts', {
        type: 'get_page_info',
        catalog_mode: 'compact',
        city_id: city,
        page: 'cart',
      });
      expect(props.data1).toMatchObject({
        page,
        all_items: [{ id: 1 }],
        links: { phone: '123' },
      });
      const html = renderToStaticMarkup(
        React.createElement(CartPage, { page, cityName: city })
      );
      expect(html).toContain('<title>Корзина Жако</title>');
      expect(html).toContain('name="description" content="Ваш заказ"');
      expect(html).toContain('name="robots" content="noindex, nofollow"');
      expect(html).not.toContain('rel="canonical"');
    }
  );

  it.each(['samara', 'togliatti'])(
    'у общего документа один canonical, а ссылки остаются в %s',
    async (city) => {
      const slug = 'sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud';
      api
        .mockResolvedValueOnce({
          page: {
            page_h: 'Условия хранения',
            title: 'Хранение',
            description: 'Сроки из CMS',
            content: '<a href="/contacts">Контакты</a>',
          },
        })
        .mockResolvedValueOnce({ page: {} });
      const { props } = await loadText(
        ssrContext({ params: { city, page: slug } })
      );
      assert.isDefined(props);
      const html = renderToStaticMarkup(React.createElement(CityPage, props));
      const canonical = 'https://jacofood.ru/togliatti/' + slug;
      expect(html).toContain('rel="canonical" href="' + canonical + '"');
      expect(html).toContain('property="og:url" content="' + canonical + '"');
      expect(JSON.stringify(props.data1.schema)).toContain(canonical);
      expect(html).toContain('href="/' + city + '/contacts"');
      expect(html).toContain('name="description" content="Сроки из CMS"');
    }
  );

  it.each([
    ['samara', 'О сети кафе в Самаре'],
    ['togliatti', 'О сети кафе в Тольятти'],
  ])(
    'использует SEO и H1 страницы /%s/about, сохраняя разделы и фотографии',
    async (city, heading) => {
      api
        .mockResolvedValueOnce({
          page: {
            page_h: heading,
            title: 'Компания Жако',
            description: 'О сети Жако',
            content: '<h1>Старый текст из CMS</h1>',
          },
        })
        .mockResolvedValueOnce({ page: {} });
      const req = context('about');
      req.query.city = city;
      const { props } = await loadAbout(req);
      assert.isDefined(props);
      const html = renderToStaticMarkup(React.createElement(About, props));
      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(html).toContain(`>${heading}</h1>`);
      expect(html).toContain('<title>Компания Жако</title>');
      expect(html).toContain('name="description" content="О сети Жако"');
      expect(html.match(/id="tag[1-8]"/g)).toHaveLength(8);
      expect(html).toContain('new_main_min.png');
      expect(html).toContain(
        'Жако — сеть кафе с доставкой превосходной еды и оптимизма.'
      );
      expect(html).not.toContain('Старый текст из CMS');
      expect(props.data1.page).not.toHaveProperty('content');
    }
  );

  it('показывает оба города на / и сохраняет исходные параметры в ссылках до гидратации', async () => {
    api
      .mockResolvedValueOnce({
        page: {
          page_h: 'Ваш город',
          content: '<p>Зона доставки</p><script>unexpected()</script>',
        },
      })
      .mockResolvedValueOnce({ page: {} });
    const { props } = await loadStart(
      ssrContext({ resolvedUrl: '/?id=a%2Fb&id=B' })
    );
    const html = renderToStaticMarkup(
      React.createElement(CitySelectionPage, props)
    );
    expect(html).toMatch(/<h1[^>]*>Ваш город<\/h1>/);
    expect(html).toContain('<p>Зона доставки</p>');
    expect(html).not.toContain('unexpected()');
    expect(html).toContain('href="/togliatti?id=a%2Fb&amp;id=B"');
    expect(html).toContain('href="/samara?id=a%2Fb&amp;id=B"');
  });

  it('сохраняет выбор города при отсутствии текста из CMS', () => {
    const html = renderToStaticMarkup(
      React.createElement(CitySelectionPage, { page: null })
    );
    expect(html).toMatch(/<h1[^>]*>Выберите город доставки<\/h1>/);
    expect(html).toContain('href="/togliatti"');
    expect(html).toContain('href="/samara"');
  });

  it('показывает произвольную страницу из CMS, очищает HTML и сохраняет город в ссылках', async () => {
    api
      .mockResolvedValueOnce({
        page: {
          page_h: 'Новый документ',
          content: '<a href="/jobs">Работа</a><script>unexpected()</script>',
        },
      })
      .mockResolvedValueOnce({
        page: { link_allergens: 'https://example.org/menu.pdf' },
      });
    const { props } = await loadText(context('new-doc'));
    assert.isDefined(props);
    const html = renderToStaticMarkup(React.createElement(CityPage, props));
    expect(html).toMatch(/<h1[^>]*>Новый документ<\/h1>/);
    expect(html).toContain('href="/samara/jobs"');
    expect(html).toContain('href="https://example.org/menu.pdf"');
    expect(html).not.toContain('unexpected()');
  });

  it('использует один запрос для схемы и списка кафе, в том числе с несколькими зонами', async () => {
    const polygon = [
      [53, 50],
      [53, 51],
      [54, 51],
    ];
    const zones = [
      { ...cafe, zone_origin: JSON.stringify(polygon) },
      { ...cafe, zone_origin: polygon },
      { ...cafe, zone_origin: '{' },
    ];
    api
      .mockResolvedValueOnce({
        page: { page_h: 'Наши кафе' },
        cities: [{ link: 'samara', name: 'Самара' }],
      })
      .mockResolvedValueOnce({ page: {} })
      .mockResolvedValueOnce({ zones });
    const { props } = await loadContacts(context('contacts'));
    assert.isDefined(props);
    expect(props.data1.locations).toMatchObject({
      center: [53.22, 50.13],
      points: [{ addr: cafe.addr, zones: [polygon, polygon] }],
    });
    const html = renderToStaticMarkup(React.createElement(Contacts, props));
    expect(html).toMatch(/<h1[^>]*>Наши кафе<\/h1>/);
    expect(html).toContain(cafe.addr);
    expect(html).toContain(cafe.phone);
    expect(
      api.mock.calls.filter(([, params]) => params.type === 'get_addr_zone_web')
    ).toHaveLength(1);
  });

  it('различает пустой список, повреждённые координаты и недоступный API', async () => {
    expect(normalizeLocations({ zones: [] })).toEqual({
      center: [],
      points: [],
    });
    expect(
      normalizeLocations({
        zones: [{ ...cafe, xy_point: { latitude: 103, longitude: 50 } }],
      })
    ).toBeNull();
    api
      .mockResolvedValueOnce({ page: { page_h: 'Контакты' } })
      .mockResolvedValueOnce({ page: {} })
      .mockResolvedValueOnce({ transport_error: true });
    const req = context('contacts');
    const { props } = await loadContacts(req);
    assert.isDefined(props);
    expect(req.res.setHeader).toHaveBeenLastCalledWith(
      'Cache-Control',
      'no-store'
    );
    expect(
      renderToStaticMarkup(React.createElement(Contacts, props))
    ).toContain('Повторить');
  });
});
