import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import { expect, it } from 'vitest';
import { priceCart } from '@/site/entities/session/model/promotionPricing';
import type {
  Product,
  Promotion,
} from '@/site/entities/session/model/contracts';

dayjs.extend(isoWeek);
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
