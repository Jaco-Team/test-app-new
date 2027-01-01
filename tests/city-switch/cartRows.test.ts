import dayjs from 'dayjs';
import { expect, expectTypeOf, it } from 'vitest';
import { calculateCartAt } from '@/site/entities/session/pricing';
import type { CartState, StoredCart } from '@/site/entities/session/types';
import { decodeResponse } from '@/site/shared/api/decodeResponse';
import { reconcileCartItems } from '@/site/shared/lib/cityCart';
import type { CartLine, GiftLine, PriceItem } from '@/storefront/entities/cart';

const request = {
  type: 'get_page_info',
  city_id: 'samara',
  page: 'about',
  catalog_mode: 'compact',
};
const limit = { item_id: '11', dop_item_id: '17', max_count: '2' };
const page = {
  page: { page_h: 'О нас' },
  cats: [],
  cities: [],
  all_items: [{ id: '11', name: 'Ролл', price: '250', cat_id: 4 }],
  free_items: [limit],
  need_dop: { rolls: [{ id: 17, price: '0' }], pizza: [] },
};

it('старый полный ответ даёт числовые цены и лимиты без изменения исходных данных', () => {
  const snapshot = structuredClone(page);
  for (const max_count of ['-1', '0', '2']) {
    const data = { ...page, free_items: [{ ...limit, max_count }] };
    expect(decodeResponse(request, data)).toEqual({
      kind: 'success',
      data: {
        ...page,
        all_items: [{ ...page.all_items[0], price: 250 }],
        free_items: [{ ...limit, max_count: Number(max_count) }],
      },
    });
    expect(data.free_items[0].max_count).toBe(max_count);
  }
  expect(page).toEqual(snapshot);
});

it.each([
  { free_items: [{ ...limit, max_count: -2 }] },
  { free_items: [{ ...limit, max_count: '1.2' }] },
  { free_items: [{ ...limit, item_id: '' }] },
  { free_items: [{ ...limit, dop_item_id: 0 }] },
  { free_items: [null] },
  { need_dop: { rolls: [{}] } },
  { need_dop: { pizza: [{ id: 17, price: -1 }] } },
  { need_dop: { rolls: null } },
])('отклоняет повреждённый каталог целиком %j', (change) => {
  expect(decodeResponse(request, { ...page, ...change }).kind).toBe('invalid');
});

it('восстанавливает строки по каталогу и разделяет покупку, подарок и бесплатные приборы', () => {
  const roll = { id: 11, name: 'Ролл', price: 250, cat_id: 4, type: 1 };
  const sticks = { id: 17, name: 'Палочки', price: 0, cat_id: 7, type: 3 };
  const allItems = [roll, sticks];
  const saved: StoredCart = {
    items: [
      { id: '11', count: '1' },
      { item_id: 11, count: 1 },
      { item_id: 17, count: '8' },
      { id: 404, count: 1 },
    ],
  };
  const { items, removed } = reconcileCartItems(saved.items ?? [], allItems);
  expect(removed).toEqual([{ id: 404, count: 1 }]);
  const result = calculateCartAt(
    {
      items,
      allItems,
      cityExtras: [sticks],
      freeItems: [{ item_id: 11, dop_item_id: 17, max_count: 1 }],
      needDops: page.need_dop,
      typeOrder: 'dev',
      orderAddr: null,
      orderPic: null,
      checkPromo: null,
      promoInfo: {
        status_promo: true,
        limits: {},
        promo_action: 2,
        items_add: [{ item_id: 11, count: 1, price: 0 }],
      },
    },
    dayjs('2026-12-29T12:00')
  );
  expectTypeOf(result.items).toEqualTypeOf<CartLine[]>();
  expectTypeOf(result.itemsWithPromo).toEqualTypeOf<GiftLine[]>();
  expectTypeOf<GiftLine>().not.toMatchTypeOf<CartState['items'][number]>();
  expectTypeOf<GiftLine>().not.toMatchTypeOf<PriceItem>();
  expectTypeOf<{
    item_id: number;
    count: number;
  }>().not.toMatchTypeOf<PriceItem>();
  expectTypeOf<typeof roll>().not.toMatchTypeOf<CartLine>();
  expect(result.items).toMatchObject([
    { item_id: 11, count: 2, one_price: 250, all_price: 500 },
    { item_id: 17, count: 3, one_price: 0, all_price: 0 },
  ]);
  expect(result.itemsWithPromo).toMatchObject([
    { item_id: 11, count: 1, disabled: true, one_price: 250, all_price: 0 },
  ]);
  expect(result.dopListCart).toMatchObject([
    { id: 17, count: 3, one_price: 0 },
  ]);
  expect(result.itemsOffDops).toEqual([
    result.items[0],
    result.itemsWithPromo[0],
  ]);
  expect(result.allPrice).toBe(500);
});
