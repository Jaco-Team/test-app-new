import dayjs from 'dayjs';
import { priceCart } from '@/storefront/entities/cart';
import type { Promotion } from '@/storefront/shared/model/checkout';
import {
  itemQuantityLimit,
  utensilLimits,
} from '@/storefront/shared/lib/cartLimits';
import {
  getCartDisplayRows,
  getCartExtraGroups,
  getCityExtras,
} from '@/storefront/shared/lib/cartExtras';
import type { ProductItem } from '@/storefront/entities/product';
import limits from './utensils.togliatti.json';

export type Counts = Record<string, number>;
export type CartLine = {
  product: ProductItem;
  quantity: number;
  subtotal: number;
  promoPrice?: number;
  locked?: boolean;
};

// Тестовые условия для веток, которые не приходят в снимке набора МАМБО.
const rules: Record<
  string,
  {
    description: string;
    applies?: (item: ProductItem) => boolean;
    minimum?: number;
    percent?: number;
    amount?: number;
    gift?: string;
  }
> = {
  СЕТ: {
    description: '100 ₽ на «Атлантида сет»',
    applies: (item) => item.id === '172',
    amount: 100,
  },
  РОЛЛЫ: {
    description: '15% на все фирменные роллы в заказе',
    applies: (item) => item.cat_id === '10',
    percent: 15,
  },
  ДОСТАВКА: {
    description:
      '10% на весь заказ при доставке от 1 000 ₽. Стоимость доставки не входит в сумму для расчёта скидки.',
    minimum: 1000,
    percent: 10,
  },
  ПОДАРОК: {
    description: '«Закат» за 1 ₽ при заказе от 500 ₽',
    minimum: 500,
    gift: '33',
  },
};

export function promoIssue(code: string, lines: CartLine[], pickup = false) {
  if (code === 'ВЫХОДНОЙ')
    return 'К сожалению, сегодня промокод не работает. Пожалуйста, проверьте дни работы промокода.';
  if (code === 'ДОСТАВКА' && pickup)
    return 'Вот незадача! Этот промокод действует только на доставку.';
  const rule = rules[code];
  if (!rule) return '';
  const paid = lines.filter((line) => !line.locked);
  if (rule.applies && !paid.some(({ product }) => rule.applies?.(product)))
    return 'В корзине нет блюд для этого промокода.';
  if (
    paid.reduce((sum, line) => sum + line.subtotal, 0) < (rule.minimum || 0)
  ) {
    return 'Эх, не хватает суммы для активации промокода! Может, добавим в корзину что-нибудь ещё?';
  }
  return '';
}

export function canApplyRule(
  code: string,
  lines: CartLine[],
  items: ProductItem[]
) {
  const rule = rules[code];
  return (
    !!rule &&
    !promoIssue(code, lines) &&
    (!rule.gift || items.some((item) => item.id === rule.gift))
  );
}

// Порядок need_dop и лимиты free_items в снимке города. В паре сначала палочки, затем вилки.
const needDops = {
  rolls: [22, 18, 19, 17, 237].map((id) => ({ id })),
  pizza: [20, 142].map((id) => ({ id })),
};
const allowances = Object.entries(limits).flatMap(
  ([item_id, [sticks, forks]]) => [
    { item_id, dop_item_id: 17, max_count: sticks },
    { item_id, dop_item_id: 237, max_count: forks },
  ]
);
// Условия предложений из снимка раздела акций Тольятти.
export const bundles: Record<
  string,
  { items: string[]; price: number; samara: number }
> = {
  МАМБО: { items: ['172', '135'], price: 2053, samara: 2113 },
  КОКОДЖАМБО: { items: ['296', '160', '131'], price: 3577, samara: 3677 },
  ЖАКОМБО: { items: ['131', '135', '228'], price: 1887, samara: 1947 },
  ВКУСНО: { items: ['238', '137'], price: 2179, samara: 2239 },
};

// Зафиксированы условия буднего дня на дату снимка меню Самары.
export const pastaIds = ['269', '270', '272'];

// Истории задают условия акции и фиксированное время. Цены каждой строки,
// округление, количество подарков и итог рассчитывает та же модель, что и сайт.
const snapshot = dayjs('2026-12-29T12:00');

function promotion(
  code: string,
  rule: (typeof rules)[string] | undefined,
  lines: CartLine[],
  city: string
): Promotion | null {
  const bundle = bundles[code];
  if (bundle) {
    const regular = lines.reduce(
      (sum, { product }) =>
        bundle.items.includes(product.id) ? sum + Number(product.price) : sum,
      0
    );
    const price = city === 'Самара' ? bundle.samara : bundle.price;
    return {
      limits: { items: bundle.items },
      promo_action: 1,
      sale: {
        cat_sale: 7,
        type_price: 1,
        count_sale: Math.max(0, regular - price),
      },
    };
  }
  if (code === 'ПАСТАЖАКО' && city === 'Самара') {
    return {
      limits: {},
      promo_action: 3,
      items_on_price: pastaIds.map((id) => ({ id, price: 305 })),
    };
  }
  if (!rule) return null;
  const limits = { summ: { min: rule.minimum ?? 0, max: 0 } };
  if (rule.gift) {
    return {
      limits,
      promo_action: 2,
      items_add: [{ item_id: rule.gift, count: 1, price: 1 }],
    };
  }
  return {
    limits,
    promo_action: 1,
    sale: {
      cat_sale: code === 'СЕТ' ? 1 : code === 'РОЛЛЫ' ? 2 : 7,
      type_price: rule.amount === undefined ? 2 : 1,
      count_sale: rule.amount ?? rule.percent,
      sale_action: code === 'СЕТ' ? [172] : code === 'РОЛЛЫ' ? [10] : [],
    },
  };
}

export function normalizeCounts(
  items: Pick<ProductItem, 'id' | 'price' | 'cat_id'>[],
  counts: Counts,
  promo = ''
) {
  const result: Counts = {};
  const max: Counts = {};
  let subtotal = 0;
  const rows = [];
  for (const { id, cat_id, price } of items) {
    const limit = itemQuantityLimit(Number(id));
    if (limit === 1) max[id] = limit;
    if (!Number.isSafeInteger(counts[id]) || counts[id] <= 0) continue;
    const count = Math.min(limit, counts[id]);
    result[id] = count;
    subtotal += count * Number(price);
    rows.push({ id, cat_id, count });
  }
  const rule = rules[promo];
  const gift =
    rule?.gift && subtotal >= (rule.minimum ?? 0)
      ? items.find((item) => item.id === rule.gift)
      : undefined;
  Object.assign(
    max,
    utensilLimits(rows, gift ? [{ ...gift, count: 1 }] : [], allowances)
  );
  for (const [id, limit] of Object.entries(max)) {
    if (result[id] > limit) result[id] = limit;
  }
  return { counts: result, max };
}

export function cartSummary(
  items: ProductItem[],
  input: Counts,
  promo = '',
  city = 'Тольятти'
) {
  const { counts, max } = normalizeCounts(items, input, promo);
  const catalog = items.map((item) => ({
    ...item,
    count: String(counts[item.id] ?? 0),
  }));
  const lines: CartLine[] = catalog.flatMap((product) => {
    const quantity = counts[product.id];
    const price = Number(product.price);
    return quantity && Number.isFinite(price)
      ? [{ product, quantity, subtotal: price * quantity }]
      : [];
  });
  const rule = canApplyRule(promo, lines, items) ? rules[promo] : undefined;
  const prices = priceCart(
    {
      items: lines.map(({ product, quantity }) => ({
        item_id: product.id,
        price: Number(product.price),
        count: quantity,
        cat_id: product.cat_id,
      })),
      allItems: catalog.map(({ id, price, cat_id }) => ({
        id,
        price: Number(price),
        cat_id,
      })),
      typeOrder: 'dev',
      orderAddr: null,
    },
    promotion(promo, rule, lines, city),
    snapshot
  );
  for (const [index, row] of prices.items.entries()) {
    if (row.all_price !== lines[index].subtotal) {
      lines[index].promoPrice = row.all_price;
    }
  }
  const gift = prices.itemsWithPromo[0];
  const giftProduct = gift
    ? catalog.find((item) => item.id === String(gift.item_id))
    : undefined;
  const { itemsOffDops, dopListCart } = getCartDisplayRows({
    cityExtras: getCityExtras(catalog),
    needDops,
    allItems: catalog,
    itemsWithPromo: giftProduct
      ? [{ ...giftProduct, disabled: true, count: gift.count }]
      : [],
    items: lines.map(({ product, quantity }) => ({
      ...product,
      count: quantity,
    })),
  });
  if (giftProduct && gift.count) {
    lines.push({
      product: giftProduct,
      quantity: gift.count,
      subtotal: Number(giftProduct.price) * gift.count,
      locked: true,
      promoPrice: gift.all_price,
    });
  }
  const extras = getCartExtraGroups(dopListCart);
  const toLines = (
    rows: { id: string | number; disabled?: boolean }[]
  ): CartLine[] =>
    rows.flatMap(({ id, disabled }) => {
      const line = lines.find(
        (row) => row.product.id === String(id) && !!row.locked === !!disabled
      );
      if (line) return [line];
      const product = catalog.find((item) => item.id === String(id));
      if (!product) return [];
      const quantity = counts[id] || 0;
      return [
        { product, quantity, subtotal: Number(product.price) * quantity },
      ];
    });
  const subtotal = prices.allPriceWithoutPromo;
  const discount = subtotal - prices.allPrice;
  return {
    catalog,
    counts,
    lines,
    subtotal,
    discount,
    total: prices.allPrice,
    count: prices.itemsCount,
    dishes: toLines(itemsOffDops),
    utensils: toLines(extras.utensils),
    sauces: toLines(extras.sauces),
    max,
    promo: discount > 0 ? promo : '',
    promoDescription: rule?.description,
    savedPromo: promo,
    promoError: promo && discount === 0 ? promoIssue(promo, lines) : '',
  };
}

export type Cart = ReturnType<typeof cartSummary>;
