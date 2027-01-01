import type { CartPromoPorts } from './ports';
import Cookies from 'js-cookie';
import { api } from '@/site/shared/api/client';
import {
  removeSessionStorageItem,
  setSessionStorageItem,
} from '@/site/shared/lib/browserStorage';
import type { CartContext, CartState, PromoLookup } from './cart';
import type { Id, Promotion } from './contracts';
import {
  calculateCart,
  quantitiesChanged,
  quantityNotice,
} from './cartCalculation';
import { promoResponseText } from './promotionPricing';

const emptyResult = { st: false, text: '' };
const staleResult: PromoLookup = { ...emptyResult, reason: 'stale' };
const networkMessage =
  'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.';

function forgetCode() {
  removeSessionStorageItem('promo_name');
  Cookies.remove('promo_name');
}

export function createCartPromotions({
  set,
  get,
  stores,
}: CartContext<CartPromoPorts>) {
  function recalculate(promoInfo: Promotion | null, local = false) {
    const state = get();
    const prices = calculateCart(
      { ...state, promoInfo },
      local ? 'local' : 'confirmed'
    );
    set({ promoInfo, ...prices });
    get().setCartLocalStorage({ touch: false });
    if (quantitiesChanged(state.items, prices.items)) {
      stores.header.getState().setActiveModalAlert(true, quantityNotice, false);
    }
    return prices.checkPromo ?? emptyResult;
  }

  let pending:
    | {
        code: string;
        city: Id;
        token: string;
        request: symbol;
        result: Promise<PromoLookup>;
      }
    | undefined;

  async function checkCode(
    code: string,
    city: Id,
    token: string,
    request: symbol
  ): Promise<PromoLookup> {
    const currentCity = stores.cities.getState().thisCity;
    const data = {
      type: 'get_promo' as const,
      city_id: city,
      promo_name: code,
    };
    const json = await api('cart', data).catch(() => null);

    // Поздний ответ не должен заменять новый код или восстанавливать удалённый.
    if (get().promoRequest !== request) return staleResult;
    set({ promoRequest: null });
    if (
      currentCity !== stores.cities.getState().thisCity ||
      token !== stores.header.getState().token
    ) {
      return staleResult;
    }

    void stores.profile.getState().saveUserActions('check_promo', code);
    if (!json || typeof json !== 'object' || json.transport_error) {
      const previous = get().promoInfo;
      const error: PromoLookup = {
        st: false,
        code,
        reason: 'unavailable',
        text: (json && promoResponseText(json)) || networkMessage,
      };
      if (
        previous?.limits &&
        previous.promo_name === code &&
        Cookies.get('promo_name') === code
      ) {
        // Локальную скидку оставляем для просмотра, но она не подтверждает заказ.
        const local = recalculate(previous);
        set({
          checkPromo: { ...local, reason: 'unavailable', text: error.text },
        });
        return error;
      }
      if (previous) forgetCode();
      recalculate(null);
      set({ checkPromo: error });
      return error;
    }

    const promoInfo = {
      ...json,
      promo_name: code,
      text: promoResponseText(json),
    };
    if (
      json.st === false ||
      json.status_promo === false ||
      !json.limits ||
      typeof json.limits !== 'object'
    ) {
      forgetCode();
      const error: PromoLookup =
        json.st === false || json.status_promo === false
          ? {
              st: false,
              code,
              text:
                promoInfo.text ||
                'Промокод не найден. Возможно, его уже активировали.',
            }
          : { st: false, code, reason: 'unavailable', text: networkMessage };
      recalculate(null);
      set({ checkPromo: error });
      return error;
    }

    // Код может быть действительным даже до набора минимальной суммы.
    setSessionStorageItem('promo_name', code);
    Cookies.set('promo_name', code, { expires: 1 });
    return recalculate(promoInfo);
  }

  return {
    getInfoPromo: async (promoName, city) => {
      const code = promoName.trim();
      if (!code) {
        const hadPromo = Boolean(get().promoInfo || get().promoRequest);
        set({ promoRequest: null });
        forgetCode();
        const result = recalculate(null);
        if (hadPromo)
          void stores.profile.getState().saveUserActions('remove_promo', '');
        return result;
      }

      // Уход из поля и переход к оформлению могут запросить один код одновременно.
      const target = city ?? stores.cities.getState().thisCity;
      if (target == null || !String(target).trim()) {
        const error = {
          st: false,
          text: 'Выберите город для проверки промокода.',
        };
        set({ promoRequest: null, checkPromo: error });
        return error;
      }
      const token = stores.header.getState().token;
      if (
        pending &&
        pending.code === code &&
        pending.city === target &&
        pending.token === token &&
        pending.request === get().promoRequest
      ) {
        return pending.result;
      }
      const request = Symbol();
      set({ promoRequest: request });
      const result = checkCode(code, target, token, request).finally(() => {
        if (pending?.request === request) pending = undefined;
      });
      pending = { code, city: target, token, request, result };
      return result;
    },

    setDataPromoBasket: () => {
      recalculate(get().promoInfo, true);
    },
    promoCheck: () => recalculate(get().promoInfo, true),
  } satisfies Partial<CartState>;
}
