import type { CartItemPorts } from './ports';
import { clearCheckoutId } from '@/site/shared/lib/checkoutIdentity';
import {
  getCartDisplayRows,
  getExtraItemId,
} from '@/site/shared/lib/cartExtras';
import {
  isCartProductAvailable,
  isUtensil,
  itemQuantityLimit,
  utensilLimits,
} from '@/site/shared/lib/cartLimits';
import { calculateCart, type CartInput } from './cartCalculation';
import type { CartContext, CartState } from './cart';

export function createCartItems({
  set,
  get,
  stores,
}: CartContext<CartItemPorts>) {
  function commit(items: CartInput['items']) {
    const state = get();
    // Доступность времени зависит от состава заказа.
    const schedule = { dateTimeOrder: null, timePreOrder: null };
    const prices = calculateCart({ ...state, items, ...schedule }, 'local');
    if (!prices.itemsCount) clearCheckoutId();
    const slot = state.dateTimeOrder;
    const scheduled =
      slot && Number(slot.id) !== -1 && slot.name !== 'В ближайшее время';
    set({ ...schedule, ...prices, ...(scheduled && { openDopsForm: false }) });
    get().setCartLocalStorage();
    if (scheduled && prices.itemsCount) {
      stores.header
        .getState()
        .setActiveModalAlert(
          true,
          'Состав заказа изменился. Выберите время заново.',
          false
        );
    }
  }

  return {
    getItems: () => {
      set(calculateCart(get(), 'local'));
      get().setCartLocalStorage({ touch: false });
    },

    setNeedDops: (needDops) => {
      set({ needDops, ...getCartDisplayRows({ ...get(), needDops }) });
    },

    check_need_dops: () => set(getCartDisplayRows(get())),

    check_max_count: (item_id) => {
      const id = Number(item_id);
      const { allItems, freeItems, items, itemsWithPromo } = get();
      const product = allItems.find((item) => Number(item.id) === id);
      if (!product || !isCartProductAvailable(product)) return 0;
      return isUtensil(id)
        ? utensilLimits(items, itemsWithPromo, freeItems)[id]
        : itemQuantityLimit(id);
    },

    plus: (item_id) => {
      const id = Number(item_id);
      const { items, allItems, check_max_count } = get();
      const limit = check_max_count(id);
      if (!limit && isUtensil(id)) {
        stores.header
          .getState()
          .setActiveModalAlert(true, 'Приборы положены только к блюдам', false);
        return;
      }
      const index = items.findIndex(
        (item) => getExtraItemId(item) === id && !item.disabled
      );
      const count = Number(items[index]?.count ?? 0);
      if (count >= limit) return;
      const product = allItems.find((item) => Number(item.id) === id);
      if (!product) return;
      const next: CartInput['items'] = [...items];
      next[index < 0 ? items.length : index] = {
        ...product,
        item_id: product.id,
        one_price: product.price,
        count: count + 1,
      };
      commit(next);
      void stores.profile
        .getState()
        .saveUserActions('plus_item', product.name, product.price, item_id);
    },

    minus: (item_id, type) => {
      const id = Number(item_id);
      const items = get().items;
      const index = items.findIndex(
        (item) => getExtraItemId(item) === id && !item.disabled
      );
      if (index < 0) return;
      const item = items[index];
      const count = Number(item.count);
      const next = [...items];
      if (type === 'zero' || count <= 1) next.splice(index, 1);
      else next[index] = { ...item, count: count - 1 };
      commit(next);
      void stores.profile
        .getState()
        .saveUserActions('minus_item', item.name, item.one_price, item_id);
    },
  } satisfies Partial<CartState>;
}
