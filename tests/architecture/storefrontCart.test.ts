import dayjs from 'dayjs';
import { expect, test } from 'vitest';
import {
  calculateCartAt,
  type CartInput,
} from '@/site/entities/session/pricing';
import type { ProductItem } from '@/storefront/entities/product';
import { cartSummary, type Counts } from '@stories/widgets/cart/model/summary';

const allItems = [
  { id: 172, name: 'Атлантида сет', price: 1499, cat_id: 1 },
  { id: 135, name: 'Пепперони', price: 659, cat_id: 14 },
  { id: 33, name: 'Закат', price: 389, cat_id: 10 },
  { id: 269, name: 'Паста', price: 419, cat_id: 20 },
];

const menu: ProductItem[] = allItems.map(({ id, name, price, cat_id }) => ({
  id: String(id),
  name,
  price: String(price),
  cat_id: String(cat_id),
  cat_name: '',
  img_app: '',
  link: '',
  tmp_desc: '',
  marc_desc: '',
  marc_desc_full: '',
  size_pizza: '0',
  count_part: '1',
  weight: '100',
  is_new: '0',
  is_hit: '0',
  is_updated: '0',
  tags: [],
}));

type Scenario = {
  code: string;
  city?: string;
  counts: Counts;
  promo: CartInput['promoInfo'];
  total: number;
};

const gift = {
  limits: { summ: { min: 500, max: 0 } },
  promo_action: 2,
  items_add: [{ item_id: 33, count: 1, price: 1 }],
};

const scenarios: Scenario[] = [
  { code: '', counts: { 172: 1, 135: 1 }, promo: null, total: 2158 },
  {
    code: 'СЕТ',
    counts: { 172: 2 },
    total: 2798,
    promo: {
      limits: {},
      promo_action: 1,
      sale: { cat_sale: 1, type_price: 1, count_sale: 100, sale_action: [172] },
    },
  },
  {
    code: 'РОЛЛЫ',
    counts: { 33: 1 },
    total: 330,
    promo: {
      limits: {},
      promo_action: 1,
      sale: { cat_sale: 2, type_price: 2, count_sale: 15, sale_action: [10] },
    },
  },
  {
    code: 'ДОСТАВКА',
    counts: { 172: 1, 135: 1 },
    total: 1942,
    promo: {
      limits: { summ: { min: 1000, max: 0 }, type_order: 3 },
      promo_action: 1,
      sale: { cat_sale: 7, type_price: 2, count_sale: 10 },
    },
  },
  { code: 'ПОДАРОК', counts: { 135: 1 }, promo: gift, total: 660 },
  { code: 'ПОДАРОК', counts: { 33: 1 }, promo: gift, total: 389 },
  {
    code: 'МАМБО',
    counts: { 172: 1, 135: 1 },
    city: 'Тольятти',
    total: 2053,
    promo: {
      limits: { items: [172, 135] },
      promo_action: 1,
      sale: { cat_sale: 7, type_price: 1, count_sale: 105 },
    },
  },
  {
    code: 'МАМБО',
    counts: { 172: 1, 135: 1 },
    city: 'Самара',
    total: 2113,
    promo: {
      limits: { items: [172, 135] },
      promo_action: 1,
      sale: { cat_sale: 7, type_price: 1, count_sale: 45 },
    },
  },
  {
    code: 'ПАСТАЖАКО',
    counts: { 269: 2 },
    city: 'Самара',
    total: 610,
    promo: {
      limits: {},
      promo_action: 3,
      items_on_price: [{ id: 269, price: 305 }],
    },
  },
];

test.each(scenarios)(
  'сайт и витрина совпадают для «$code» на $total ₽',
  ({ promo, city, counts, code, total }) => {
    const site = calculateCartAt(
      {
        allItems,
        items: allItems.flatMap((item) =>
          counts[item.id]
            ? [{ ...item, item_id: item.id, count: counts[item.id] }]
            : []
        ),
        typeOrder: 'dev',
        orderAddr: null,
        orderPic: 0,
        promoInfo: promo,
        checkPromo: null,
        cityExtras: [],
        freeItems: [],
        needDops: {},
      },
      dayjs('2026-12-29T12:00')
    );
    const story = cartSummary(menu, counts, code, city);
    expect(site.allPrice).toBe(total);
    expect(story).toMatchObject({
      total,
      subtotal: site.allPriceWithoutPromo,
      discount: site.allPriceWithoutPromo - total,
      count: site.itemsCount,
    });
    const expected = [...site.items, ...site.itemsWithPromo].map((row) => [
      String(row.item_id),
      row.count,
      row.all_price,
    ]);
    expect(
      story.lines.map((line) => [
        line.product.id,
        line.quantity,
        line.promoPrice ?? line.subtotal,
      ])
    ).toEqual(expected);
  }
);
