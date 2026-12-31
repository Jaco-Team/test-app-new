import type { Product } from '@/site/entities/session/model/contracts';
import type { CartState } from '@/site/entities/session/model/cart';

export function sumItems(items?: Product[]) {
  return (
    items?.reduce(
      (total, item) => total + Number(item.count) * Number(item.one_price),
      0
    ) ?? 0
  );
}

type CartAmounts = Pick<
  CartState,
  'itemsOffDops' | 'dopListCart' | 'checkPromo' | 'allPrice'
>;

function hasPromoPrice({
  itemsOffDops,
  dopListCart,
  checkPromo,
  allPrice,
}: CartAmounts) {
  return Boolean(
    checkPromo?.st &&
    allPrice != null &&
    (itemsOffDops.length || dopListCart.some((item) => Number(item.count) > 0))
  );
}

export function cartTotal(cart: CartAmounts) {
  if (hasPromoPrice(cart)) return Number(cart.allPrice);
  return sumItems(cart.itemsOffDops) + sumItems(cart.dopListCart);
}

export function basketAmounts(cart: CartAmounts) {
  const fullPrice = sumItems(cart.itemsOffDops) + sumItems(cart.dopListCart);
  const discounted = hasPromoPrice(cart);
  return {
    fullPrice,
    discounted,
    subtotal: discounted ? Number(cart.allPrice) : fullPrice,
  };
}

type DeliveryState = Pick<
  CartState,
  'orderAddr' | 'typeOrder' | 'checkPromo' | 'promoInfo'
>;

// Право на бесплатную доставку может дать как адрес, так и действующий код.
export function freeDeliveryFlag(
  state: DeliveryState,
  addressFlag = state.orderAddr?.free_drive
) {
  const byAddress = state.typeOrder === 'dev' && Number(addressFlag) === 1;
  const byPromo =
    state.checkPromo?.st && Number(state.promoInfo?.limits?.free_drive) === 1;
  return byAddress || byPromo ? 1 : 0;
}

type CheckoutAmounts = CartAmounts &
  Pick<CartState, 'free_drive' | 'typeOrder' | 'typePay' | 'orderAddr'>;

export function checkoutAmounts(cart: CheckoutAmounts) {
  const amounts = basketAmounts(cart);
  const online = ['online', 'sbp', 'pay_page'].includes(cart.typePay?.id ?? '');
  let delivery = 0;
  if (cart.typeOrder === 'dev') {
    // При бесплатной доставке и нулевом итоге после скидки сервер
    // добавляет 1 ₽ к онлайн-платежу. Самовывоз под это правило не попадает.
    if (Number(cart.free_drive) === 1) {
      if (
        online &&
        amounts.subtotal === 0 &&
        (cart.itemsOffDops.length || amounts.fullPrice)
      )
        delivery = 1;
    } else {
      delivery = Number(cart.orderAddr?.sum_div ?? 0);
    }
  }
  return { ...amounts, delivery, total: amounts.subtotal + delivery };
}
