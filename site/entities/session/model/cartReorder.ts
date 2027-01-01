import type { ReorderPorts } from './ports';
import Router from 'next/router';
import Cookies from 'js-cookie';
import { reachGoal } from '@/site/shared/analytics/metrika';
import { removeSessionStorageItem } from '@/site/shared/lib/browserStorage';
import { clearCardCheckoutRequest } from '@/site/shared/lib/cardCheckout';
import { reconcileCartItems } from '@/site/shared/lib/cityCart';
import { clearPendingSbpOrder } from '@/site/shared/lib/sbpPayment';
import {
  calculateCart,
  quantitiesChanged,
  quantityNotice,
} from './cartCalculation';
import type { CartState, CartContext } from './cart';

export function createCartReorder({
  set,
  get,
  stores,
}: CartContext<ReorderPorts>) {
  return {
    repeatOrder: (order, mobile = false) => {
      const city = stores.cities.getState().thisCity;
      const header = stores.header.getState();
      const { items, removed, adjusted } = reconcileCartItems(
        order?.order_items ?? [],
        get().allItems
      );
      const source = order?.order;
      const pickup = Number(source?.type_order_) === 2;
      if (
        !city ||
        !source ||
        (!pickup && Number(source.type_order_) !== 1) ||
        !items.length ||
        removed.length
      ) {
        header.setActiveModalAlert(
          true,
          'Не удалось повторить заказ: проверьте доступность и количество товаров.',
          false
        );
        return;
      }

      // У неудачного повтора не должно быть побочных эффектов, включая сброс оплаты.
      const address = pickup ? null : (source.street_info ?? null);
      const cafe = pickup ? (source.pic_info ?? null) : null;
      const checkout = {
        typeOrder: pickup ? ('pic' as const) : ('dev' as const),
        orderPic: cafe,
        orderAddr: address,
        point_id: cafe?.id ?? address?.point_id ?? null,
        summDiv: address?.sum_div ?? 0,
        comment: address ? (source.comment ?? address.comment ?? '') : '',
        sdacha: '',
        typePay: pickup ? { id: 'cash', name: 'В кафе' } : null,
        dateTimeOrder: null,
        timePreOrder: null,
        datePreOrder: null,
        promoInfo: null,
        promoRequest: null,
        addressRequest: null,
      };
      const promoName = source.promo_name?.trim();
      const prices = calculateCart(
        { ...get(), ...checkout, items },
        promoName ? 'restoringPromo' : 'confirmed'
      );
      if (!prices.items.length) {
        header.setActiveModalAlert(
          true,
          'Не удалось повторить заказ: товары больше недоступны.',
          false
        );
        return;
      }

      get().clearCheckoutData({ persist: false });
      get().resetPaidConfirmation();
      clearCardCheckoutRequest(header.token);
      clearPendingSbpOrder();
      removeSessionStorageItem('promo_name');
      Cookies.remove('promo_name');
      set({
        ...checkout,
        ...prices,
        itemsPromo: [],
        pendingSbpOrder: null,
        checkNewOrder: null,
        cardEmbeddedContext: null,
        cardHostedContext: null,
        cardHostedUrl: null,
      });
      get().setCartLocalStorage();
      if (promoName) void get().getInfoPromo(promoName, city);
      stores.profile.getState().closeOrder();
      if (adjusted || quantitiesChanged(items, prices.items))
        header.setActiveModalAlert(true, quantityNotice, false);
      void stores.profile.getState().saveUserActions('open_card', '', 0);
      if (mobile) {
        reachGoal('open_basket');
        void Router.push('/' + city + '/cart');
      } else {
        header.setActiveBasket(true);
      }
    },
  } satisfies Partial<CartState>;
}
