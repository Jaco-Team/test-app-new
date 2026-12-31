import { assert, describe, expect, it } from 'vitest';
import {
  articleSchema,
  categorySchema,
  contactLocationsSchema,
  deliverySchema,
  menuSchema,
  organizationSchema,
  promotionListSchema,
  promotionPath,
  promotionSchema,
  restaurantSchema,
  serializeStructuredData,
} from '@/site/shared/seo/structuredData';

describe('разметка страниц Жако', () => {
  it('связывает организацию и ресторан с городом и только реальными данными', () => {
    const links = { link_vk: 'https://vk.ru/jacofood_tlt', link_tg: '' };
    const point = { addr: 'Ленинградская 47', phone: '8 (8482) 90-30-52' };
    const organization = organizationSchema(links, {});
    const restaurant = restaurantSchema('togliatti', [point], links);

    expect(organization.sameAs).toEqual(['https://vk.ru/jacofood_tlt']);
    assert.isNotNull(restaurant);
    expect(restaurant.branchOf['@id']).toBe(organization['@id']);
    expect(restaurant.hasMenu).toBe('https://jacofood.ru/togliatti/menu');
    expect(restaurant).not.toHaveProperty('openingHoursSpecification');
    expect(restaurantSchema('samara', [], {})).toBeNull();
  });

  it('публикует разделы и действительные цены города без карточек с отдельными URL', () => {
    const menu = menuSchema('samara', [{ name: 'Роллы', link: 'rolly' }]);
    const category = categorySchema('samara', 'rolly', {
      main_cat: [{ id: 1, name: 'Роллы', link: 'rolly' }],
      items: [
        {
          name: 'Сеты',
          link: 'sety',
          main_id: 1,
          items: [
            { name: 'Вулкан сет', price: 1449, tmp_desc: 'Горячий ролл' },
            { name: 'Нет цены', price: 0 },
          ],
        },
      ],
    });

    assert.isNotNull(menu);
    assert.isNotNull(category);
    expect(menu.hasMenuSection[0]).toHaveProperty(
      'url',
      'https://jacofood.ru/samara/menu/rolly'
    );
    expect(category.hasMenuSection[0].hasMenuItem).toHaveLength(1);
    expect(category.hasMenuSection[0].hasMenuItem[0].offers).toEqual({
      '@type': 'Offer',
      price: 1449,
      priceCurrency: 'RUB',
    });
    expect(category.hasMenuSection[0].hasMenuItem[0]).not.toHaveProperty('url');
  });

  it('не размечает скрытые акции и не придумывает цену', () => {
    const banners = [
      {
        link: '3_pasty',
        title: 'Паста',
        text: '<p>Три пасты по специальной цене</p>',
        is_active: 1,
        is_active_actii: 1,
        date_end: '2026-12-31',
      },
      { link: 'old', title: 'Старая', is_active: 0, is_active_actii: 1 },
    ];
    expect(
      promotionListSchema('samara', banners)?.itemListElement
    ).toHaveLength(1);
    const offer = promotionSchema('samara', banners[0]);
    assert.isNotNull(offer);
    expect(offer['@type']).toBe('Offer');
    expect(offer).not.toHaveProperty('price');
    expect(offer.validThrough).toBe('2026-12-31');
    expect(promotionSchema('samara', banners[0], true)).toBeNull();
  });

  it.each(['samara', 'togliatti'])(
    'использует канонический адрес в разметке акций %s',
    (city) => {
      const banner = {
        link: '  MaMbO  ',
        title: 'Промокод MAMBO',
        text: 'Введите MAMBO',
        is_active: 1,
        is_active_actii: 1,
      };
      const expected = `https://jacofood.ru/${city}/akcii/mambo`;
      expect(
        promotionListSchema(city, [banner])?.itemListElement[0]
      ).toMatchObject({
        name: banner.title,
        url: expected,
      });
      expect(promotionSchema(city, banner)).toMatchObject({
        name: banner.title,
        description: banner.text,
        url: expected,
        '@id': `${expected}#offer`,
      });
    }
  );

  it('кодирует slug как один сегмент URL после нормализации регистра', () => {
    expect(promotionPath(' SALE/25 ')).toBe('/akcii/sale%2F25');
  });

  it.each(['samara', 'togliatti'])(
    'не выдаёт онлайн-конкурс %s за очное мероприятие',
    (city) => {
      expect(
        promotionSchema(city, {
          link: 'konkurs_otzivov',
          title: 'Конкурс',
          text: '<p>Конкурс отзывов</p>',
          is_active: 1,
          is_active_actii: 1,
          date_start: '2026-01-01',
          date_end: '2026-12-31',
        })
      ).toBeNull();
      expect(
        promotionListSchema(city, [
          {
            link: 'konkurs_otzivov',
            title: 'Конкурс',
            is_active: 1,
            is_active_actii: 1,
          },
        ])?.itemListElement[0].url
      ).toBe(`https://jacofood.ru/${city}/akcii/konkurs_otzivov`);
    }
  );

  it('использует адреса точек, текст статьи и данные доставки без вымышленных полей', () => {
    const point = {
      id: 4,
      addr: 'Куйбышева 113',
      phone: '8 (846) 300-46-53',
      xy_point: { latitude: 53.189625, longitude: 50.090608 },
    };
    const locations = contactLocationsSchema('samara', [point, point]);
    assert.isNotNull(locations);
    expect(locations['@graph']).toHaveLength(1);
    expect(locations['@graph'][0].geo?.latitude).toBe(53.189625);
    expect(locations['@graph'][0]).not.toHaveProperty(
      'openingHoursSpecification'
    );

    const article = articleSchema('samara', {
      page_h: 'Памятка',
      content:
        '<p>Берегите здоровье.</p><img src="data:image/jpeg;base64,AAAA">',
      date_time_update: '2025-10-17 00:00:00',
    });
    assert.isNotNull(article);
    expect(article.articleBody).toBe('Берегите здоровье.');
    expect(article).not.toHaveProperty('datePublished');
    expect(
      articleSchema('samara', {
        page_h: 'Памятка',
        content: '<img src="data:image/jpeg;base64,AAAA">',
      })
    ).toBeNull();
    const delivery = deliverySchema('samara', { page_h: 'Доставка в Самаре' });
    assert.isNotNull(delivery);
    expect(delivery).not.toHaveProperty('offers');
  });

  it('экранирует HTML при записи JSON-LD', () => {
    const serialized = serializeStructuredData({
      name: '</script><script>alert(1)</script>',
    });
    expect(serialized).not.toContain('<');
    expect(JSON.parse(serialized).name).toBe(
      '</script><script>alert(1)</script>'
    );
  });
});
