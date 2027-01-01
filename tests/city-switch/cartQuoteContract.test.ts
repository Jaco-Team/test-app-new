import dayjs from 'dayjs';
import { afterEach, expect, it, vi } from 'vitest';
import {
  checkoutAmounts,
  priceCart,
  type CartLine,
  type GiftLine,
} from '@/storefront/entities/cart';
import { cartPaymentOptions } from '@/storefront/shared/lib/cartPaymentOptions';
import { orderCityTime } from '@/storefront/shared/lib/orderCityTime';
import type { Promotion } from '@/storefront/shared/model/checkout';
import { quoteChanges } from '@/site/entities/session/pricing';
import { decodeResponse } from '@/site/shared/api/decodeResponse';
import matrix from '../contracts/cart-quote-cases.json';
import samples from '../contracts/site-responses.json';

const { check_my_cart: sample } = samples;
type Quote = Omit<typeof sample.quote, 'my_cart_promo'> & {
  my_cart_promo: typeof sample.quote.my_cart;
};
const results: Record<string, Partial<Quote>> = matrix.results;
const errors: Record<string, string> = matrix.errors;

// Отображаем настройки акции из тестовой БД в поля get_promo.
// В матрице все дни разрешены, дата ограничена только выбранным временем.
function promotion(promo: typeof matrix.promo): Promotion {
  const { promo_type_sale: scope } = promo;
  const targets =
    scope === 1 ? promo.promo_items_1 : scope === 2 ? promo.promo_cat_1 : [];
  return {
    status_promo: true,
    promo_action: promo.promo_action,
    limits: {
      point_id: promo.point_id,
      free_drive: promo.free_drive,
      type_order: promo.type_order,
      time: { min: promo.time1, max: promo.time2 },
      summ: { min: promo.promo_summ, max: promo.promo_summ_to },
      promo_conditions: promo.promo_conditions,
      promo_count_cart: promo.promo_count_cart,
      promo_conditions_cat: promo.promo_conditions_cat,
      promo_con_count: promo.promo_con_count,
      promo_con_summ: promo.promo_con_summ,
      promo_type_cat: promo.promo_type_cat,
    },
    sale:
      promo.promo_action === 1
        ? {
            cat_sale: scope,
            count_sale: promo.count_promo,
            type_price: promo.promo_type,
            sale_action: targets,
          }
        : [],
    items_add: promo.promo_action === 2 ? promo.promo__items : [],
    items_on_price: promo.promo_action === 3 ? promo.add_items_on_price : [],
  };
}

function quoteLine(row: CartLine | GiftLine) {
  return {
    id: row.item_id,
    name: row.name,
    count: row.count,
    full_price: row.one_price * row.count,
    new_full_price: row.all_price,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it.each(matrix.cases)('check_my_cart — $name', (scenario) => {
  vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(
    '2026-12-31T12:00:00+04:00'
  );
  const order = { ...matrix.request, ...scenario.request };
  const promo = order.promoName
    ? promotion({ ...matrix.promo, ...scenario.promo })
    : null;
  const policy = { ...matrix.policy, ...scenario.policy };
  vi.stubEnv('NEXT_PUBLIC_SBP_ENABLED', String(policy.sbp));
  const now = orderCityTime();
  const schedule = {
    date: order.tomorrow ? now.tomorrow : now.date,
    id: order.time,
  };
  const items = order.cart.map(({ item_id, count }) => {
    const product = matrix.catalog.find(({ id }) => item_id === id);
    if (!product) throw new Error('В тестовом каталоге нет товара ' + item_id);
    return { ...product, item_id, one_price: product.price, count };
  });
  const typeOrder: 'pic' | 'dev' = order.typeOrder === 1 ? 'pic' : 'dev';
  const orderAddr =
    typeOrder === 'dev'
      ? { point_id: order.point_id, ...matrix.zone, ...scenario.zone }
      : null;
  const pricing = priceCart(
    {
      allItems: matrix.catalog,
      items,
      typeOrder,
      orderAddr,
      orderPic: { id: order.point_id },
    },
    promo,
    dayjs(schedule.date + 'T' + schedule.id)
  );

  const request = { type: 'check_my_cart', typePay: order.typePay };
  if (scenario.error) {
    // Город точки и стоп-лист авторитетно проверяет Laravel.
    if (['limits', 'point'].includes(scenario.error))
      expect(pricing.checkPromo?.st).toBe(false);
    const text = errors[scenario.error];
    expect(text).toBeTruthy();
    const data = { st: false, text };
    expect(decodeResponse(request, data)).toEqual({ kind: 'rejected', data });
    return;
  }

  if (!scenario.result || !results[scenario.result])
    throw new Error('Не задан ожидаемый расчёт');
  const expected = { ...sample.quote, ...results[scenario.result] };
  expected.sum_div = scenario.delivery ?? 0;
  expected.total += expected.sum_div;
  const data = {
    ...sample,
    payment_error: scenario.payment_error ?? sample.payment_error,
    quote: expected,
  };
  expect(decodeResponse(request, data)).toEqual({ kind: 'success', data });

  if (promo) expect(pricing.checkPromo?.st).toBe(true);
  const cart = {
    ...pricing,
    typeOrder,
    orderAddr,
    typePay: { id: order.typePay },
    itemsOffDops: [...pricing.items, ...pricing.itemsWithPromo],
    dopListCart: [],
  };
  const amounts = checkoutAmounts(cart);
  // get_promo передаёт первую группу скидок. Все дополнительные скидки
  // из check_my_cart нужно показать до подтверждения заказа.
  const changes = quoteChanges(cart, expected);
  if (scenario.preview) {
    expect(changes).toEqual([
      'Пицца — 1 шт. за 400 ₽ → 1 шт. за 320 ₽',
      'Итого — 950 ₽ → 870 ₽',
    ]);
  } else {
    expect(changes).toEqual([]);
  }
  const preview = scenario.preview
    ? { ...sample.quote, ...results[scenario.preview] }
    : expected;
  const { paymentOptions } = cartPaymentOptions({
    typeOrder,
    policy,
    schedule,
  });
  expect(paymentOptions.some(({ id }) => id === order.typePay)).toBe(
    !data.payment_error
  );
  expect(preview).toMatchObject({
    point_id: order.point_id,
    all_price: pricing.allPriceWithoutPromo,
    new_all_price: amounts.subtotal,
    discount: pricing.allPriceWithoutPromo - amounts.subtotal,
    sum_div: amounts.delivery,
    total: amounts.total,
    my_cart: pricing.items.map(quoteLine),
    my_cart_promo: pricing.itemsWithPromo.map(quoteLine),
    payment_methods: paymentOptions.map(({ id }) => id),
  });
});
