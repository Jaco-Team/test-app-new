import { reachGoal, vkTmrReachGoal } from '@/site/shared/analytics/metrika';
import { trackUmami } from '@/site/shared/analytics/umami';

function createMetrikaTracker(city: string) {
  const trackEvent = (
    event: string,
    params: {
      productId?: string | number;
      item_id?: number | string;
      price?: number | string;
    } = {}
  ) => {
    switch (event) {
      // открытие карточки товара
      case 'open_item': {
        reachGoal('open_item', { tovar: params.productId });
        // Воронка товаров «Маркетинг» в Chef: одинаковые item_id/tovar у просмотра и добавления.
        trackUmami('product_view', {
          item_id: Number(params.item_id) || undefined,
          tovar: params.productId,
          price: Number(params.price) || undefined,
        });

        if (city === 'samara') {
          vkTmrReachGoal('product', {
            city,
            value: params?.price ?? 0,
            params: { product_id: params.item_id },
          });
        }

        try {
          // roistat.event.send('open_item');
        } catch (e) {
          console.log(e);
        }

        break;
      }

      // перешел в корзину
      case 'open_card': {
        reachGoal('open_card');

        if (city === 'samara') {
          vkTmrReachGoal('zakaz_on', { city });
        }

        try {
          // roistat.event.send('open_card');
        } catch (e) {
          console.log(e);
        }

        break;
      }

      // подтверждение корзины, переход к оплате
      case 'cart_confirm': {
        reachGoal('confirm_card');

        if (city === 'samara') {
          vkTmrReachGoal('zakaz_off', { city });
        }

        try {
          // roistat.event.send('confirm_card');
        } catch (e) {
          console.log(e);
        }

        break;
      }

      // успешная онлайн оплата
      case 'true_pay_online_order': {
        if (city === 'samara') {
          vkTmrReachGoal('zakaz_oplata', {
            city,
            value: params?.price ?? 0,
          });
        }

        // В Тольятти общая цель для всех способов оплаты отправляется из trackPurchase.

        break;
      }

      // добавление товара в корзину
      case 'add_item': {
        trackUmami('product_add', {
          item_id: Number(params.item_id) || undefined,
          tovar: params.productId,
          price: Number(params.price) || undefined,
        });

        if (city === 'samara') {
          vkTmrReachGoal('korzina', {
            city,
            value: params?.price ?? 0,
            params: { product_id: params.item_id },
          });
        }

        if (city === 'togliatti') {
          vkTmrReachGoal('korzina', { city });
        }

        break;
      }

      default:
        break;
    }
  };

  return trackEvent;
}

export default createMetrikaTracker;
