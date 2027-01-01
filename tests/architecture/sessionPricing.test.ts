import dayjs from 'dayjs';
import { expect, test, vi } from 'vitest';
import {
  calculateCartAt,
  type CartInput,
} from '@/site/entities/session/pricing';

vi.mock('zustand/traditional', () => {
  throw new Error('Для расчёта не нужны экземпляры хранилищ');
});
vi.mock('@/site/shared/api/client', () => {
  throw new Error('Для расчёта не нужен сетевой клиент');
});

test('сумма зависит от переданной даты и состава, повторный расчёт не изменяет данные', () => {
  const products = [
    { id: 11, item_id: 11, count: 2, price: 300, type: 1, cat_id: 10 },
    { id: 12, item_id: 12, count: 1, price: 400, type: 1, cat_id: 14 },
  ];
  const state: CartInput = {
    items: products,
    allItems: products,
    typeOrder: 'dev',
    orderAddr: null,
    orderPic: 0,
    promoInfo: {
      status_promo: true,
      limits: { dows: { 7: 0, 1: 1 } },
      promo_action: 1,
      sale: { cat_sale: 3, type_price: 1, count_sale: 100 },
    },
    checkPromo: null,
    cityExtras: [],
    freeItems: [],
    needDops: {},
  };
  const original = structuredClone(state);
  const monday = dayjs('2026-12-28T12:00');
  const result = calculateCartAt(state, monday);
  expect(result).toMatchObject({
    allPrice: 900,
    allPriceWithoutPromo: 1000,
    cart_is: 'all',
    checkPromo: { st: true },
  });
  expect(calculateCartAt(state, dayjs('2026-12-27T12:00'))).toMatchObject({
    allPrice: 1000,
    checkPromo: { st: false },
  });
  expect(calculateCartAt(state, monday)).toEqual(result);
  expect(state).toEqual(original);
});
