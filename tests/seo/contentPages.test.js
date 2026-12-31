import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CitySelectionPage, { getServerSideProps as loadStart } from '@/pages/index.jsx';
import CityPage, { getServerSideProps as loadText } from '@/pages/[city]/[page].jsx';
import Contacts, { getServerSideProps as loadContacts } from '@/pages/[city]/contacts.jsx';
import About, { getServerSideProps as loadAbout } from '@/pages/[city]/about.jsx';
import { getServerSideProps as loadCart } from '@/pages/[city]/cart.jsx';
import { api } from '@/components/api';
import { normalizeLocations } from '@stories/entities/contacts/model/normalizeLocations';

vi.mock('@/components/api', () => ({ api: vi.fn() }));
vi.mock('@/components/footer.js', () => ({ default: () => null }));
vi.mock('@/utils/serverHeaderCategories', () => ({ loadHeaderCategories: async () => [] }));
vi.mock('next/router', () => ({ useRouter: () => ({ asPath: '/samara/contacts' }) }));
vi.mock('next/head', () => ({ default: ({ children }) => children }));

function context(page) {
  const params = { city: 'samara', page };
  return { params, query: params, req: { headers: {} }, res: { setHeader: vi.fn() } };
}

const cafe = {
  addr: 'Тестовая 1',
  phone: '8 (000) 000-00-00',
  xy_point: { latitude: '53.22', longitude: '50.13' },
};

describe('страницы с общими компонентами Storybook', () => {
  it.each(['samara', 'togliatti'])('использует собственные метаданные корзины /%s/cart', async (city) => {
    api.mockClear();
    const page = { title: 'Корзина Жако', description: 'Ваш заказ' };
    api.mockResolvedValueOnce({ page, all_items: [{ id: 1 }] })
      .mockResolvedValueOnce({ page: { phone: '123' } });
    const req = context('cart');
    req.query.city = city;
    const { props } = await loadCart(req);
    expect(api).toHaveBeenNthCalledWith(1, 'contacts', {
      type: 'get_page_info', city_id: city, page: 'cart',
    });
    expect(props.data1).toMatchObject({ page, all_items: [{ id: 1 }], links: { phone: '123' } });
  });

  it.each([
    ['samara', 'О сети кафе в Самаре'],
    ['togliatti', 'О сети кафе в Тольятти'],
  ])('использует SEO и H1 страницы /%s/about, сохраняя разделы и фотографии', async (city, heading) => {
    api.mockResolvedValueOnce({ page: {
      page_h: heading, title: 'Компания Жако', description: 'О сети Жако',
      content: '<h1>Старый текст из CMS</h1>',
    } }).mockResolvedValueOnce({ page: {} });
    const req = context('about');
    req.query.city = city;
    const { props } = await loadAbout(req);
    const html = renderToStaticMarkup(React.createElement(About, props));
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`>${heading}</h1>`);
    expect(html).toContain('<title>Компания Жако</title>');
    expect(html).toContain('name="description" content="О сети Жако"');
    expect(html.match(/id="tag[1-8]"/g)).toHaveLength(8);
    expect(html).toContain('new_main_min.png');
    expect(html).toContain('Жако — сеть кафе с доставкой превосходной еды и оптимизма.');
    expect(html).not.toContain('Старый текст из CMS');
    expect(props.data1.page).not.toHaveProperty('content');
  });

  it('показывает оба города на / и сохраняет исходные параметры в ссылках до гидратации', async () => {
    api.mockResolvedValueOnce({ page: {
      page_h: 'Ваш город',
      content: '<p>Зона доставки</p><script>unexpected()</script>',
    } }).mockResolvedValueOnce({ page: {} });
    const { props } = await loadStart({ res: { setHeader: vi.fn() }, resolvedUrl: '/?id=a%2Fb&id=B' });
    const html = renderToStaticMarkup(React.createElement(CitySelectionPage, props));
    expect(html).toMatch(/<h1[^>]*>Ваш город<\/h1>/);
    expect(html).toContain('<p>Зона доставки</p>');
    expect(html).not.toContain('unexpected()');
    expect(html).toContain('href="/togliatti?id=a%2Fb&amp;id=B"');
    expect(html).toContain('href="/samara?id=a%2Fb&amp;id=B"');
  });

  it('сохраняет выбор города при отсутствии текста из CMS', () => {
    const html = renderToStaticMarkup(React.createElement(CitySelectionPage, { page: null }));
    expect(html).toMatch(/<h1[^>]*>Выберите город доставки<\/h1>/);
    expect(html).toContain('href="/togliatti"');
    expect(html).toContain('href="/samara"');
  });

  it('показывает произвольную страницу из CMS, очищает HTML и сохраняет город в ссылках', async () => {
    api.mockResolvedValueOnce({ page: {
      page_h: 'Новый документ',
      content: '<a href="/jobs">Работа</a><script>unexpected()</script>',
    } }).mockResolvedValueOnce({ page: { link_allergens: 'https://example.org/menu.pdf' } });
    const { props } = await loadText(context('new-doc'));
    const html = renderToStaticMarkup(React.createElement(CityPage, props));
    expect(html).toMatch(/<h1[^>]*>Новый документ<\/h1>/);
    expect(html).toContain('href="/samara/jobs"');
    expect(html).toContain('href="https://example.org/menu.pdf"');
    expect(html).not.toContain('unexpected()');
  });

  it('использует один запрос для схемы и списка кафе, в том числе с несколькими зонами', async () => {
    const polygon = [[53, 50], [53, 51], [54, 51]];
    const zones = [
      { ...cafe, zone_origin: JSON.stringify(polygon) },
      { ...cafe, zone_origin: polygon },
      { ...cafe, zone_origin: '{' },
    ];
    api.mockResolvedValueOnce({ page: { page_h: 'Наши кафе' }, cities: [{ link: 'samara', name: 'Самара' }] })
      .mockResolvedValueOnce({ page: {} }).mockResolvedValueOnce({ zones });
    const { props } = await loadContacts(context('contacts'));
    expect(props.data1.locations).toMatchObject({
      center: [53.22, 50.13],
      points: [{ addr: cafe.addr, zones: [polygon, polygon] }],
    });
    const html = renderToStaticMarkup(React.createElement(Contacts, props));
    expect(html).toMatch(/<h1[^>]*>Наши кафе<\/h1>/);
    expect(html).toContain(cafe.addr);
    expect(html).toContain(cafe.phone);
    expect(api.mock.calls.filter(([, params]) => params.type === 'get_addr_zone_web')).toHaveLength(1);
  });

  it('различает пустой список, повреждённые координаты и недоступный API', async () => {
    expect(normalizeLocations({ zones: [] })).toEqual({ center: [], points: [] });
    expect(normalizeLocations({ zones: [{ ...cafe, xy_point: { latitude: 103, longitude: 50 } }] })).toBeNull();
    api.mockResolvedValueOnce({ page: { page_h: 'Контакты' } })
      .mockResolvedValueOnce({ page: {} }).mockResolvedValueOnce({ transport_error: true });
    const req = context('contacts');
    const { props } = await loadContacts(req);
    expect(req.res.setHeader).toHaveBeenLastCalledWith('Cache-Control', 'no-store');
    expect(renderToStaticMarkup(React.createElement(Contacts, props))).toContain('Повторить');
  });
});
