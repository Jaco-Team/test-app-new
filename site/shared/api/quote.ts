import type { CartQuote, QuoteLine } from './responses';

const money = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function validLine(line: unknown): line is QuoteLine {
  return (
    record(line) &&
    money(line.id) &&
    line.id > 0 &&
    typeof line.name === 'string' &&
    money(line.count) &&
    line.count > 0 &&
    money(line.full_price) &&
    money(line.new_full_price)
  );
}

export function validQuote(quote: unknown): quote is CartQuote {
  if (
    !record(quote) ||
    typeof quote.cart_hash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(quote.cart_hash) ||
    !Array.isArray(quote.my_cart) ||
    !quote.my_cart.length ||
    !Array.isArray(quote.my_cart_promo) ||
    !Array.isArray(quote.payment_methods) ||
    !quote.payment_methods.every((id) =>
      ['cash', 'sbp', 'online'].includes(id)
    ) ||
    !money(quote.point_id) ||
    quote.point_id <= 0 ||
    !money(quote.all_price) ||
    !money(quote.new_all_price) ||
    !money(quote.discount) ||
    !money(quote.sum_div) ||
    !money(quote.total)
  )
    return false;
  const rows: unknown[] = [...quote.my_cart, ...quote.my_cart_promo];
  return (
    rows.every(validLine) &&
    quote.all_price === rows.reduce((sum, line) => sum + line.full_price, 0) &&
    quote.new_all_price ===
      rows.reduce((sum, line) => sum + line.new_full_price, 0) &&
    quote.discount === quote.all_price - quote.new_all_price &&
    quote.total === quote.new_all_price + quote.sum_div
  );
}
