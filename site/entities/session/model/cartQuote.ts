import type { CartQuote, QuoteLine } from '@/site/shared/api/responses';
import type { CartLine, GiftLine } from '@/storefront/entities/cart';
import type { CartState } from './cart';
import { checkoutAmounts } from './cartTotals';

export { validQuote } from '@/site/shared/api/quote';

function lineChanges(
  before: (CartLine | GiftLine)[],
  after: QuoteLine[],
  gift = false
) {
  const changes: string[] = [];
  const remaining = before.filter((row) => Number(row.count) > 0);
  const name = (label: string) => (gift ? `Подарок «${label}»` : label);
  for (const row of after) {
    const index = remaining.findIndex(
      (entry) => Number(entry.item_id) === row.id
    );
    const prev = index < 0 ? undefined : remaining.splice(index, 1)[0];
    const count = prev?.count ?? 0;
    const price = prev?.all_price ?? 0;
    if (count !== row.count || price !== row.new_full_price) {
      changes.push(
        `${name(row.name)} — ${count} шт. за ${price} ₽ → ${row.count} шт. за ${row.new_full_price} ₽`
      );
    }
  }
  for (const row of remaining) {
    changes.push(`${name(row.name || 'Товар')} — больше нет в заказе`);
  }
  return changes;
}

type CartPreview = Pick<CartState, 'items' | 'itemsWithPromo'> &
  Parameters<typeof checkoutAmounts>[0];

export function quoteChanges(cart: CartPreview, quote: CartQuote) {
  const { total, delivery } = checkoutAmounts(cart);
  const changes = [
    ...lineChanges(cart.items, quote.my_cart),
    ...lineChanges(cart.itemsWithPromo, quote.my_cart_promo, true),
  ];
  if (delivery !== quote.sum_div)
    changes.push(`Доставка — ${delivery} ₽ → ${quote.sum_div} ₽`);
  if (total !== quote.total)
    changes.push(`Итого — ${total} ₽ → ${quote.total} ₽`);
  return changes;
}
