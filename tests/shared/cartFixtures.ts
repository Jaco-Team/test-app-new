import type { CartLine } from '@/storefront/entities/cart';
import type { CartState } from '@/site/entities/session/types';

export function cartLine(
  item_id: CartLine['item_id'],
  count = 1,
  one_price = 100
): CartLine {
  return { item_id, count, one_price, all_price: count * one_price };
}

export function extraLine(id: number): CartState['dopListCart'][number] {
  return { id, item_id: id, count: 0, price: 0, one_price: 0 };
}
