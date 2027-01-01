import { getCartDisplayRows } from '@/site/shared/lib/cartExtras';
import { isUtensil, utensilLimits } from '@/site/shared/lib/cartLimits';
import type { PriceItem } from '@/storefront/entities/cart';
import type { CartState, PromoLookup } from './cart';
import { priceCart } from './promotionPricing';

const rolls = new Set([4, 9, 10, 12, 13]);

export const quantityNotice =
  'Количество товаров в корзине изменилось. Проверьте состав заказа.';

export function quantitiesChanged(
  before: CartState['items'],
  after: CartState['items']
) {
  return (
    before.length !== after.length ||
    before.some((row, i) => row.count !== after[i].count)
  );
}

type CalculationMode = 'confirmed' | 'local' | 'restoringPromo';
export type CartInput = Pick<
  CartState,
  | 'allItems'
  | 'typeOrder'
  | 'orderAddr'
  | 'orderPic'
  | 'promoInfo'
  | 'freeItems'
  | 'checkPromo'
  | 'cityExtras'
  | 'needDops'
> & { items: PriceItem[] };

export function calculateCart(
  state: CartInput & Pick<CartState, 'resolvePreorderBase' | 'dateTimeOrder'>,
  mode: CalculationMode = 'confirmed'
) {
  return calculateCartAt(
    state,
    state.resolvePreorderBase(state.dateTimeOrder),
    mode
  );
}

// Сначала определяем подарки. Лимиты приборов зависят от итогового числа блюд,
// поэтому прежние строки отображения и счётчики здесь не используются.
export function calculateCartAt(
  state: CartInput,
  base: Parameters<typeof priceCart>[2],
  mode: CalculationMode = 'confirmed'
) {
  let prices = priceCart(state, state.promoInfo, base);
  // Пока восстанавливаем код, заказ заблокирован promoRequest. Сокращаем
  // приборы только после ответа, когда известно число подарочных порций.
  while (
    mode !== 'restoringPromo' &&
    prices.items.some((item) => isUtensil(Number(item.item_id)))
  ) {
    const limits = utensilLimits(
      prices.items,
      prices.itemsWithPromo,
      state.freeItems
    );
    if (!prices.items.some((item) => item.count > limits[Number(item.item_id)]))
      break;
    // Каждая итерация только уменьшает количество. Если удалённый прибор
    // требовался для подарка, проверяем лимиты уже без подарка.
    const items = prices.items.flatMap((item) => {
      const limit = limits[Number(item.item_id)];
      if (limit == null || item.count <= limit) return [item];
      return limit > 0 ? [{ ...item, count: limit }] : [];
    });
    prices = priceCart({ ...state, items }, state.promoInfo, base);
    if (!state.promoInfo) break;
  }

  // Локальное изменение количества не подтверждает код после ошибки сети.
  const previous = state.checkPromo;
  let checkPromo: PromoLookup | null = prices.checkPromo;
  if (mode === 'local' && previous?.reason === 'unavailable') {
    checkPromo = { ...previous, st: prices.checkPromo?.st ?? false };
  } else if (mode === 'local' && !state.promoInfo && previous?.code) {
    checkPromo = previous;
  }

  const rows = [...prices.items, ...prices.itemsWithPromo];
  const hasRolls = rows.some((item) => rolls.has(Number(item.cat_id)));
  const hasPizza = rows.some((item) => Number(item.cat_id) === 14);
  return {
    ...prices,
    checkPromo,
    cart_is: hasRolls === hasPizza ? 'all' : hasRolls ? 'rolly' : 'pizza',
    ...getCartDisplayRows({ ...state, ...prices }),
  };
}
