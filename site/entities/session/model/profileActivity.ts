import { api } from '@/site/shared/api/client';
import createMetrikaTracker from '@/site/shared/analytics/createMetrikaTracker';
import type { AccountPorts } from './ports';
import type { ProfileState } from './profile';

export function createProfileActivity(stores: AccountPorts) {
  return {
    saveUserActions: async (event, param, price = 0, item_id = 0) => {
      // choose_tag_text
      // choose_tag
      // open_page_false - устаревший баннер ( стр Акции )
      // open_page_banner ( стр Акции )
      // open_banner_home
      // open_item_home
      // user_log_out
      // user_log_in
      // plus_item
      // minus_item
      // remove_promo
      // check_promo

      const city = stores.cities.getState().thisCity ?? '';
      const { token, token_tmp } = stores.header.getState();
      const trackEvent = createMetrikaTracker(city);

      if (event == 'plus_item') {
        trackEvent('add_item', {
          productId: param,
          price: price,
          item_id: item_id,
        });
      }

      if (event == 'open_item_home') {
        trackEvent('open_item', {
          productId: param,
          price: price,
          item_id: item_id,
        });
      }

      if (event == 'open_card') {
        trackEvent('open_card', {
          price: price,
        });
      }

      if (event == 'cart_confirm') {
        trackEvent('cart_confirm', {
          price: price,
        });
      }

      if (event == 'true_pay_online_order') {
        trackEvent('true_pay_online_order', {
          price: price,
        });
      }

      const normalizeActionData = (value: unknown) => {
        if (value === null || typeof value === 'undefined') {
          return '';
        }

        let rawValue = '';

        if (typeof value === 'string') {
          rawValue = value;
        } else {
          try {
            rawValue = JSON.stringify(value);
          } catch {
            rawValue = String(value);
          }
        }

        const normalized = rawValue.replace(/\s+/g, ' ').trim();

        if (normalized.length === 0) {
          return '';
        }

        if (/[<>"'{}\[\]\n\r\t]/.test(normalized)) {
          return `enc:${encodeURIComponent(normalized).slice(0, 472)}`;
        }

        return normalized.slice(0, 480);
      };

      const data = {
        type: 'save_user_actions' as const,
        user_id: token,
        user_token: token_tmp ?? '',
        city_id: city,
        event: event,
        data: normalizeActionData(param),
      };

      await api('profile', data);
    },
  } satisfies Pick<ProfileState, 'saveUserActions'>;
}
