import type { Dayjs } from 'dayjs';
import type { Promotion } from '../../../shared/model/checkout';
import type {
  CartLine,
  CatalogPrice,
  GiftLine,
  PriceItem,
  PricingInput,
  PromoResult,
} from './types';
import { freeDeliveryFlag } from './cartTotals';
import { readInteger } from './numbers';

const invalidCode = 'Промокод не найден. Возможно, его уже активировали.';

export function promoResponseText(promo: Promotion) {
  const direct = typeof promo?.text === 'string' ? promo.text.trim() : '';
  if (direct) return direct;
  const message =
    promo?.status_promo === false || promo?.st === false
      ? promo.promo_text?.false
      : promo?.promo_text?.true;
  return typeof message === 'string' ? message.trim() : '';
}

function checkConditions(
  promo: Promotion | null,
  items: CartLine[],
  total: number,
  state: PricingInput,
  base: Dayjs
): PromoResult {
  const reject = (text: string) => ({ st: false, text });
  if (!promo) return reject('');
  const limits = promo.limits;
  if (
    promo.status_promo === false ||
    promo.st === false ||
    !limits ||
    typeof limits !== 'object'
  ) {
    return reject(promoResponseText(promo) || invalidCode);
  }

  const unavailable =
    promo.promo_text?.false || 'Условия промокода не выполнены.';
  const order = state.typeOrder;
  const point =
    order === 'pic' ? (state.orderPic || null)?.id : state.orderAddr?.point_id;
  if (
    Number(limits.point_id) > 0 &&
    point &&
    Number(limits.point_id) !== Number(point)
  ) {
    return reject('Промокод не действует в выбранном кафе.');
  }
  const date = base.format('YYYY-MM-DD');
  if (
    (limits.date?.min && date < limits.date.min) ||
    (limits.date?.max && date > limits.date.max)
  ) {
    return reject(unavailable);
  }

  if (
    limits.time?.min &&
    limits.time.max &&
    limits.time.min !== '0' &&
    limits.time.max !== '0'
  ) {
    const time = base.format('HH:mm');
    const start = String(limits.time.min).slice(0, 5);
    const end = String(limits.time.max).slice(0, 5);
    const active =
      start === '00:00' && end === '00:00'
        ? true
        : start <= end
          ? time >= start && time <= end
          : time >= start || time <= end;
    if (!active) return reject(unavailable);
  }

  const min = Number(limits.summ?.min ?? 0);
  const max = Number(limits.summ?.max ?? 0);
  const condition = Number(limits.promo_conditions ?? 0);
  if ((!condition || condition === 2) && total < min) {
    return reject(
      'Эх, не хватает суммы для активации промокода! Может, добавим в корзину что-нибудь ещё?'
    );
  }
  if (max > 0 && total > max) {
    return reject(
      'Ой, сумма заказа для этого промокода слишком большая. Пожалуйста, проверьте лимит промокода.'
    );
  }
  if (readInteger(limits.dows?.[base.day() || 7]) === 0) {
    return reject(
      'К сожалению, сегодня промокод не работает. Пожалуйста, проверьте дни работы промокода.'
    );
  }

  const type = readInteger(limits.type_order);
  if (type === 2 && order !== 'pic') {
    return reject('Вот незадача! Этот промокод действует только на самовывоз.');
  }
  if (type === 3 && order !== 'dev') {
    return reject('Вот незадача! Этот промокод действует только на доставку.');
  }
  if (type === 4 || readInteger(limits.only_kassa) === 1) {
    return reject(
      'Вот незадача! Этот промокод действует только при заказе в кафе.'
    );
  }
  if (
    (!condition || condition === 1) &&
    Array.isArray(limits.items) &&
    limits.items.length
  ) {
    const ids = new Set(
      items
        .filter((item) => Number(item.count) > 0)
        .map((item) => Number(item.item_id))
    );
    if (!limits.items.every((id) => ids.has(Number(id))))
      return reject(unavailable);
  }
  // Категории считаются только по обычным блюдам, без сетов, подарков и допов.
  if (condition === 4) {
    const count = items.reduce(
      (sum, item) => (Number(item.type) === 1 ? sum + Number(item.count) : sum),
      0
    );
    if (count < Number(limits.promo_count_cart)) return reject(unavailable);
  }
  if (condition === 3 || condition === 5) {
    const totals = new Map<number, number>(
      (limits.promo_conditions_cat ?? []).map((category) => [
        Number(category),
        0,
      ])
    );
    for (const item of items) {
      if (Number(item.type) !== 1 || !item.count) continue;
      const category = Number(item.category_id ?? item.cat_id);
      if (!totals.has(category)) continue;
      const value = condition === 3 ? Number(item.all_price) : item.count;
      totals.set(category, (totals.get(category) ?? 0) + value);
    }
    const minValue = Number(
      condition === 3 ? limits.promo_con_summ : limits.promo_con_count
    );
    const values = [...totals.values()];
    const mode = Number(limits.promo_type_cat ?? 1);
    const met =
      mode === 1
        ? values.length > 0 && values.every((n) => n >= minValue)
        : mode === 2
          ? values.some((n) => n >= minValue)
          : mode === 3 && values.reduce((sum, n) => sum + n, 0) >= minValue;
    if (!met) return reject(unavailable);
  }
  return { st: true, text: promo.promo_text?.true ?? promo.text ?? '' };
}

function regularPrice(item: PriceItem): CartLine | null {
  const { item_id } = item;
  if (item_id == null) return null;
  const one_price = readInteger(item.one_price ?? item.price) || 0;
  const count = readInteger(item.count) || 0;
  return {
    name: item.name,
    type: item.type,
    item_id,
    one_price,
    count,
    all_price: one_price * count,
    img_app: item.img_app,
    cat_id: item.cat_id,
    category_id: item.category_id,
    cat_name: item.cat_name,
  };
}

function discountRows(
  rows: CartLine[],
  catalog: Map<number, CatalogPrice>,
  sale: Promotion['sale']
) {
  if (!sale || Array.isArray(sale)) return false;
  const scope = readInteger(sale.cat_sale);
  const fixed = readInteger(sale.type_price) === 1;
  const amount = readInteger(sale.count_sale);
  if (
    ![1, 2, 3, 4, 5, 7].includes(scope) ||
    ![1, 2].includes(readInteger(sale.type_price)) ||
    !(amount >= 0)
  )
    return false;

  const allowed = new Set(
    Array.isArray(sale.sale_action) ? sale.sale_action.map(Number) : []
  );
  const selectOne = scope === 4 || scope === 5;
  let eligible = rows.filter((row) => {
    if (row.all_price <= 0) return false;
    if (selectOne || scope === 7) return true;
    if (scope === 1) return allowed.has(Number(row.item_id));
    const product = catalog.get(Number(row.item_id));
    if (!product) return false;
    // В меню cat_id может быть витринной категорией. При наличии серверной
    // категории применяем её к процентам так же, как при оформлении.
    if (scope === 3 && !fixed && product.category_id != null) {
      return ![6, 7].includes(Number(product.category_id));
    }
    if ([3, 4].includes(readInteger(product.type))) return false;
    return (
      scope === 3 || allowed.has(Number(product.category_id ?? product.cat_id))
    );
  });

  // При равной цене за штуку сервер оставляет первую строку.
  if (selectOne && eligible.length) {
    eligible = [
      eligible.reduce((best, row) => {
        const better =
          scope === 4
            ? row.one_price < best.one_price
            : row.one_price > best.one_price;
        return better ? row : best;
      }),
    ];
  }

  let remaining = amount;
  for (const row of eligible) {
    row.new_one_price = row.one_price;
    let discounted: number;
    if (!fixed) {
      discounted = Math.trunc(row.all_price - (row.all_price / 100) * amount);
    } else if (scope === 1) {
      discounted = row.all_price - amount * row.count;
    } else {
      // Минимум за строку применяется после распределения общей скидки.
      const applied = Math.min(row.all_price, remaining);
      remaining -= applied;
      discounted = row.all_price - applied;
    }
    row.all_price = Math.max(selectOne ? 0 : 1, discounted);
  }
  return true;
}

function gifts(
  promo: Promotion,
  catalog: Map<number, CatalogPrice>
): GiftLine[] {
  const result: GiftLine[] = [];
  if (!Array.isArray(promo.items_add)) return result;
  for (const gift of promo.items_add) {
    const product = catalog.get(Number(gift.item_id));
    const count = readInteger(gift.count);
    const price = Number(gift.price ?? 0);
    if (
      gift.item_id == null ||
      !product ||
      product.price == null ||
      !(count > 0) ||
      !Number.isSafeInteger(price) ||
      price < 0
    )
      continue;
    result.push({
      item_id: gift.item_id,
      count,
      one_price: readInteger(product.price) || 0,
      all_price: price,
      name: product.name,
      type: product.type,
      img_app: product.img_app,
      disabled: true,
      cat_id: product.cat_id,
    });
  }
  return result;
}

// Считаем заново от базовых цен. Устаревшие скидки и подарки в расчёт не попадают.
export function priceCart(
  state: PricingInput,
  promo: Promotion | null,
  base: Dayjs
) {
  const items = state.items.map(regularPrice).filter((row) => row !== null);
  const total = items.reduce((sum, item) => sum + item.all_price, 0);
  const catalog =
    promo && new Map(state.allItems.map((item) => [Number(item.id), item]));
  if (catalog) {
    for (const row of items) {
      const product = catalog.get(Number(row.item_id));
      row.category_id = product?.category_id ?? row.category_id;
      row.type = product?.type ?? row.type;
    }
  }
  let result = checkConditions(promo, items, total, state, base);
  let itemsWithPromo: GiftLine[] = [];
  if (promo && catalog && result.st) {
    const action = readInteger(promo.promo_action);
    if (action === 1 || action === 2) {
      if (action === 1) {
        if (!discountRows(items, catalog, promo.sale)) {
          result = {
            st: false,
            text: promo.promo_text?.false || 'Условия промокода не выполнены.',
          };
        }
      } else {
        itemsWithPromo = gifts(promo, catalog);
        if (
          !itemsWithPromo.length ||
          itemsWithPromo.length !== promo.items_add?.length
        ) {
          // Нельзя добавить или посчитать только часть акционного набора.
          itemsWithPromo = [];
          result = {
            st: false,
            text:
              promo.promo_text?.false || 'Подарок недоступен в этом городе.',
          };
        }
      }
    }
    if (action === 3) {
      const prices = new Map<number, number>();
      for (const item of Array.isArray(promo.items_on_price)
        ? promo.items_on_price
        : []) {
        const price = readInteger(item.price);
        if (Number(item.id) > 0 && price >= 0)
          prices.set(Number(item.id), price);
      }
      if (!prices.size)
        result = {
          st: false,
          text: promo.promo_text?.false || 'Условия промокода не выполнены.',
        };
      for (const row of items) {
        const price = prices.get(Number(row.item_id));
        if (price != null && row.all_price > 0) {
          row.new_one_price = price;
          row.all_price = Math.max(1, price * row.count);
        }
      }
    }
  }

  const rows = [...items, ...itemsWithPromo];
  return {
    items,
    itemsWithPromo,
    checkPromo: promo ? result : null,
    free_drive: freeDeliveryFlag({
      orderAddr: state.orderAddr,
      typeOrder: state.typeOrder,
      checkPromo: result,
      promoInfo: promo,
    }),
    itemsCount: rows.reduce((sum, item) => sum + item.count, 0),
    allPriceWithoutPromo: rows.reduce(
      (sum, item) => sum + item.count * item.one_price,
      0
    ),
    allPrice: rows.reduce((sum, item) => sum + item.all_price, 0),
  };
}
