import dayjs from 'dayjs';
import { expect, it } from 'vitest';
import { priceCart } from '@/storefront/entities/cart';
import type { Product, Promotion } from '@/site/entities/session/types';

const items = [
  { id: 11, item_id: 11, count: 2, price: 300, type: 1, cat_id: 10 },
  { id: 12, item_id: 12, count: 1, price: 400, type: 1, cat_id: 14 },
];

function price(promo: Promotion, rows: Product[] = items) {
  return priceCart(
    { items: rows, allItems: rows, typeOrder: 'dev', orderAddr: null },
    { status_promo: true, limits: {}, ...promo },
    dayjs('2026-12-29T12:00')
  );
}

// Суммы на одинаковых входных данных из PromoService::applyDiscount, см. docs/store-review.md.
it.each([
  { scope: 1, type: 1, amount: 100, total: 800 },
  { scope: 4, type: 2, amount: 20, total: 880 },
  { scope: 5, type: 2, amount: 20, total: 920 },
  { scope: 444, type: 2, amount: 20, total: 1000 },
  { scope: 3, type: 1, amount: 650, total: 351 },
  { scope: 7, type: 2, amount: 100, total: 2 },
  { scope: 3, type: 2, amount: 20, total: 800 },
  { scope: 2, type: 2, amount: 20, total: 880 },
])(
  'скидка по группе $scope, тип $type, результат $total ₽',
  ({ scope, type, amount, total }) => {
    const result = price({
      promo_action: 1,
      sale: {
        cat_sale: scope,
        type_price: type,
        count_sale: amount,
        sale_action: [scope === 2 ? 10 : 11],
      },
    });
    expect(result.checkPromo?.st).toBe(scope !== 444);
    expect(result.allPrice).toBe(total);
    expect(result.allPriceWithoutPromo).toBe(1000);
    expect(result.items.reduce((sum, item) => sum + item.all_price, 0)).toBe(
      total
    );
  }
);

it.each([4, 5])(
  'из двух одинаковых цен выбирает первую строку, группа %i',
  (cat_sale) => {
    const result = price(
      { promo_action: 1, sale: { cat_sale, type_price: 2, count_sale: 100 } },
      [items[0], { ...items[1], price: 300 }]
    );
    expect(result.items.map((item) => item.all_price)).toEqual([0, 300]);
  }
);

it('спеццена не обнуляет платную строку, цена подарка относится ко всей строке', () => {
  expect(
    price({ promo_action: 3, items_on_price: [{ id: 11, price: 0 }] }).allPrice
  ).toBe(401);
  expect(
    price({ promo_action: 2, items_add: [{ item_id: 11, price: 1, count: 2 }] })
      .allPrice
  ).toBe(1001);
});

it('не подтверждает пустую спеццену и подарок с отрицательной стоимостью', () => {
  expect(price({ promo_action: 3, items_on_price: [] }).checkPromo?.st).toBe(
    false
  );
  expect(
    price({
      promo_action: 2,
      items_add: [{ item_id: 11, price: -1, count: 2 }],
    }).checkPromo?.st
  ).toBe(false);
});

// Та же корзина и границы, что в Laravel CartGatewayTest::promoLimits.
it.each([
  { condition: 2, threshold: 1000, allowed: true },
  { condition: 2, threshold: 1001, allowed: false },
  { condition: 3, threshold: 400, allowed: true },
  { condition: 3, threshold: 401, allowed: false },
  { condition: 4, threshold: 3, allowed: true },
  { condition: 4, threshold: 4, allowed: false },
  { condition: 5, threshold: 2, mode: 1, allowed: false },
  { condition: 5, threshold: 2, mode: 2, allowed: true },
  { condition: 5, threshold: 3, mode: 3, allowed: true },
])(
  'условие $condition, порог $threshold, доступен $allowed',
  ({ condition, threshold, mode, allowed }) => {
    const result = price({
      promo_action: 1,
      limits: {
        promo_conditions: condition,
        promo_type_cat: mode ?? 1,
        promo_conditions_cat: [10, 14],
        promo_con_count: threshold,
        promo_con_summ: threshold,
        promo_count_cart: threshold,
        summ: { min: threshold, max: 0 },
      },
      sale: { cat_sale: 7, type_price: 2, count_sale: 10 },
    });
    expect(result.checkPromo?.st).toBe(allowed);
    expect(result.allPrice).toBe(allowed ? 900 : 1000);
  }
);

it.each(['dev', 'pic'] as const)(
  'проверяет кафе, в том числе при ночном предзаказе %s',
  (typeOrder) => {
    const discounted = (point: number, time: string) =>
      priceCart(
        {
          items,
          allItems: items,
          typeOrder,
          orderAddr: { point_id: 8 },
          orderPic: { id: 9 },
        },
        {
          status_promo: true,
          promo_action: 2,
          limits: {
            point_id: String(point),
            time: { min: '23:00:00', max: '01:00:00' },
            free_drive: 1,
          },
          items_add: [{ item_id: 11, price: 0, count: 1 }],
        },
        dayjs(`2026-12-29T${time}`)
      );
    const point = typeOrder === 'dev' ? 8 : 9;
    expect(discounted(99, '00:00').checkPromo?.st).toBe(false);
    expect(discounted(point, '12:30').checkPromo?.st).toBe(false);
    expect(discounted(point, '00:00')).toMatchObject({
      checkPromo: { st: true },
      allPrice: 1000,
      itemsWithPromo: [{ item_id: 11, count: 1, all_price: 0 }],
    });
  }
);
