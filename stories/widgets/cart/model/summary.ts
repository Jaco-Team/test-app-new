import { itemQuantityLimit, utensilLimits } from '@/site/shared/lib/cartLimits';
import {
  getCartDisplayRows,
  getCartExtraGroups,
  getCityExtras,
} from '@/site/shared/lib/cartExtras';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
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
  const gift = rule?.gift
    ? catalog.find((item) => item.id === rule.gift)
    : undefined;
  if (rule?.applies) {
    for (const line of lines) {
      if (rule.applies(line.product)) {
        line.promoPrice = Math.max(
          0,
          line.subtotal -
            (rule.amount ??
              Math.round((line.subtotal * (rule.percent ?? 0)) / 100))
        );
      }
    }
  }
  const { itemsOffDops, dopListCart } = getCartDisplayRows({
    cityExtras: getCityExtras(catalog),
    needDops,
    allItems: catalog,
    itemsWithPromo: gift ? [{ ...gift, disabled: true, count: 1 }] : [],
    items: lines.map(({ product, quantity }) => ({
      ...product,
      count: quantity,
    })),
  });
  if (gift)
    lines.push({
      product: gift,
      quantity: 1,
      subtotal: Number(gift.price),
      locked: true,
      promoPrice: 1,
    });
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
  const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
  const combo = bundles[promo];
  const hasCombo = combo?.items.every((id) => counts[id] > 0);
  const comboAmount = lines.reduce(
    (sum, { product }) =>
      combo?.items.includes(product.id) ? sum + Number(product.price) : sum,
    0
  );
  const pastaDiscount =
    promo === 'ПАСТАЖАКО' && city === 'Самара'
      ? lines.reduce(
          (sum, { product, quantity }) =>
            pastaIds.includes(product.id)
              ? sum + Math.max(0, Number(product.price) - 305) * quantity
              : sum,
          0
        )
      : 0;
  const ruleDiscount =
    rule && !rule.applies && rule.percent
      ? Math.round((subtotal * rule.percent) / 100)
      : lines.reduce(
          (sum, line) =>
            sum + line.subtotal - (line.promoPrice ?? line.subtotal),
          0
        );
  const discount = hasCombo
    ? Math.max(
        0,
        comboAmount - (city === 'Самара' ? combo.samara : combo.price)
      )
    : pastaDiscount + ruleDiscount;
  return {
    catalog,
    counts,
    lines,
    subtotal,
    discount,
    total: subtotal - discount,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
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
