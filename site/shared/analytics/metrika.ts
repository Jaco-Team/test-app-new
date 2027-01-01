import { analyticsUrl } from './analyticsUrl';
import {
  isIsolatedSite,
  isTrackingRestrictedPage,
} from '@/site/shared/routing/tracking';
import { getCurrentCity } from './metrikaCity';
import { claimOrderEvent } from './orderEvent';
import { trackUmami } from './umami';
import { orderCheckoutData } from '@/site/shared/lib/checkoutIdentity';
import { validRecommendationExperiment } from '@/site/shared/lib/recommendations';

const MAIN_COUNTER_ID = 47085879;
type GoalParams = Record<string, unknown>;
type HitOptions = {
  title?: string;
  referer?: string;
  params?: GoalParams;
  city?: string;
};
type Purchase = {
  order?: {
    order_id?: unknown;
    id?: unknown;
    point_id?: unknown;
    sum_order?: unknown;
    revenue?: unknown;
    promo_name?: unknown;
    recommendationExperiment?: unknown;
  };
  items?: {
    id?: unknown;
    name?: unknown;
    price?: unknown;
    category?: unknown;
    quantity?: unknown;
    count?: unknown;
  }[];
  goalParams?: GoalParams;
};

const CITY_COUNTER_ID_BY_CITY: Record<string, number> = {
  samara: 100325084,
  togliatti: 100601350,
};
const ALL_COUNTER_IDS = [
  MAIN_COUNTER_ID,
  ...Object.values(CITY_COUNTER_ID_BY_CITY),
];
const VK_TMR_COUNTER_BY_CITY: Record<string, number> = {
  samara: 3621394,
  togliatti: 3637103,
};
const YM_READY_RETRY_DELAY_MS = 250;
const YM_READY_MAX_RETRIES = 40;
const USER_ID_SYNC_DELAY_MS = 400;

function getCityCounterId(city?: string | null) {
  if (!city) return null;
  const c = String(city).toLowerCase();

  return CITY_COUNTER_ID_BY_CITY[c] || null;
}

function getActiveCounterIds(cityOverride?: string) {
  const ids = [MAIN_COUNTER_ID];
  const city = cityOverride ?? getCurrentCity();
  const cityCounterId = getCityCounterId(city);

  if (cityCounterId && !ids.includes(cityCounterId)) {
    ids.push(cityCounterId);
  }

  return ids;
}

// Ошибка одного счётчика не должна прерывать отправку в остальные.
function sendYm(...args: Parameters<NonNullable<Window['ym']>>) {
  try {
    window.ym?.(...args);
  } catch {
    console.warn('Метрика не приняла событие', args[0], args[1]);
  }
}

function runWhenYmReady(callback: () => void, attempt = 0) {
  if (
    typeof window === 'undefined' ||
    isIsolatedSite() ||
    isTrackingRestrictedPage(window.location?.pathname)
  )
    return false;

  if (typeof window.ym === 'function') {
    callback();
    return true;
  }

  if (attempt >= YM_READY_MAX_RETRIES) {
    return false;
  }

  window.setTimeout(() => {
    runWhenYmReady(callback, attempt + 1);
  }, YM_READY_RETRY_DELAY_MS);

  return false;
}

function normalizeMoney(value: unknown) {
  if (value === null || value === undefined || value === '') return 0;

  const parsed = Number(String(value).replace(/\s+/g, '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeId(value: unknown) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function normalizeUrl(url: string) {
  if (typeof window === 'undefined') return String(url || '/');

  try {
    return new URL(
      url || window.location.href,
      window.location.origin
    ).toString();
  } catch {
    return window.location.href;
  }
}

function trackTelegram(goal: 'add_to_cart' | 'purchase') {
  const add = process.env.NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID;
  const purchase = process.env.NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID;
  const eventId = goal === 'add_to_cart' ? add : purchase;
  // Общая цель смешивает добавления с покупками в рекламном кабинете.
  if (
    !eventId ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(eventId) ||
    add?.trim() === purchase?.trim()
  )
    return;
  try {
    window.tgp?.('event', eventId);
  } catch {
    console.warn('Не удалось передать цель Telegram');
  }
}

function getDataLayer() {
  if (typeof window === 'undefined') return null;
  if (window.ymDataLayer && typeof window.ymDataLayer.push === 'function')
    return window.ymDataLayer;
  if (window.dataLayer && typeof window.dataLayer.push === 'function')
    return window.dataLayer;
  return null;
}

export function hitAll(url: string, options: HitOptions = {}) {
  if (typeof window === 'undefined') return false;

  const hitUrl = analyticsUrl(normalizeUrl(url));
  if (!hitUrl || isTrackingRestrictedPage(hitUrl)) return false;
  const routeCity = new URL(hitUrl).pathname.split('/')[1];
  const counters = getActiveCounterIds(options.city ?? routeCity);
  const hitOptions: HitOptions = {
    title: options.title || document.title,
  };

  if (options.referer) {
    hitOptions.referer = analyticsUrl(options.referer);
  }

  if (isObj(options.params)) {
    hitOptions.params = options.params;
  }

  return runWhenYmReady(() => {
    counters.forEach((counterId) => {
      sendYm(counterId, 'hit', hitUrl, hitOptions);
    });
  });
}

/**
 * Шлёт цель в основной счётчик (всегда) + в городской (если определён город)
 */
export function reachGoal(goal: string, params?: GoalParams, city?: string) {
  if (typeof window === 'undefined') return;
  trackUmami(goal, params);

  try {
    const counters = getActiveCounterIds(
      getCityCounterId(city) ? city : undefined
    );
    runWhenYmReady(() => {
      counters.forEach((counterId) => {
        sendYm(counterId, 'reachGoal', goal, params);
      });
    });
  } catch (e) {
    console.warn('YM reachGoal error:', e);
  }
}

/** Цели пикселя VK / Top.Mail (_tmr) для Самары и Тольятти */
export function vkTmrReachGoal(
  goal: string,
  options: { city?: string; value?: string | number; params?: GoalParams } = {}
) {
  if (
    typeof window === 'undefined' ||
    isIsolatedSite() ||
    isTrackingRestrictedPage(window.location?.pathname)
  )
    return;

  const city = options.city ?? getCurrentCity();
  const counterId = VK_TMR_COUNTER_BY_CITY[String(city || '').toLowerCase()];

  if (!counterId) return;

  const payload: GoalParams = {
    type: 'reachGoal',
    id: counterId,
    goal,
  };

  if (options.value != null && options.value !== '') {
    payload.value = options.value;
  }

  if (isObj(options.params)) {
    payload.params = options.params;
  }

  try {
    const tmr = window._tmr || (window._tmr = []);
    tmr.push(payload);
  } catch {
    console.warn('Не удалось передать цель VK');
  }
}

function isObj(v: unknown): v is GoalParams {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// 2) РАЗДЕЛЬНЫЙ: разные params для основного и городского
export function reachGoalSplit(
  goal: string,
  paramsMain?: GoalParams,
  paramsCity?: GoalParams
) {
  if (
    typeof window === 'undefined' ||
    isIsolatedSite() ||
    isTrackingRestrictedPage(window.location?.pathname)
  )
    return;

  const safeMain = isObj(paramsMain) ? paramsMain : {};
  const safeCity = isObj(paramsCity) ? paramsCity : safeMain;
  trackUmami(goal, safeMain);

  if (goal === 'add_to_cart') trackTelegram(goal);

  try {
    const city = getCurrentCity();
    runWhenYmReady(() => {
      sendYm(MAIN_COUNTER_ID, 'reachGoal', goal, safeMain);

      const cityCounterId = getCityCounterId(city);

      if (cityCounterId) {
        sendYm(cityCounterId, 'reachGoal', goal, safeCity);
      }
    });
  } catch (e) {
    console.warn('YM reachGoalSplit error:', e);
  }
}

// новое событие "Покупка" только в основной счетчик 47085879
export function reachGoalMain(
  goal: string,
  params?: GoalParams,
  cb?: () => void
) {
  if (typeof window === 'undefined') return;
  trackUmami(goal, params);

  try {
    runWhenYmReady(() => {
      if (typeof cb === 'function') {
        sendYm(MAIN_COUNTER_ID, 'reachGoal', goal, params, cb);
      } else {
        sendYm(MAIN_COUNTER_ID, 'reachGoal', goal, params);
      }
    });
  } catch (e) {
    console.warn('YM reachGoalMain error:', e);
  }
}

/** Отправляет одну цель в основной счётчик и оба городских счётчика. */
export function reachGoalAllCounters(goal: string, params?: GoalParams) {
  if (typeof window === 'undefined') return;
  trackUmami(goal, params);

  try {
    runWhenYmReady(() => {
      ALL_COUNTER_IDS.forEach((counterId) => {
        sendYm(counterId, 'reachGoal', goal, params);
      });
    });
  } catch (e) {
    console.warn('YM reachGoalAllCounters error:', e);
  }
}

export function buildPurchasePayload({
  order,
  items,
  goalParams = {},
}: Purchase) {
  const orderId = normalizeId(order?.order_id ?? order?.id);
  const pointId = Number(order?.point_id ?? goalParams?.point_id);
  const revenue = normalizeMoney(order?.sum_order ?? order?.revenue);
  const coupon = order?.promo_name ? String(order.promo_name).trim() : '';

  const products = (Array.isArray(items) ? items : []).map((item, index) => ({
    id: normalizeId(item?.id ?? index + 1),
    name: item?.name ? String(item.name) : '',
    price: normalizeMoney(item?.price),
    category: item?.category ? String(item.category) : '',
    quantity: normalizeMoney(item?.quantity ?? item?.count),
    position: index,
  }));

  return {
    orderId: orderId || null,
    recommendationExperiment: validRecommendationExperiment(
      order?.recommendationExperiment
    ),
    goalParams: {
      ...(isObj(goalParams) ? goalParams : {}),
      ...(orderId ? { id: orderId, order_id: orderId } : {}),
      ...(Number.isSafeInteger(pointId) && pointId > 0
        ? { point_id: pointId }
        : {}),
      revenue,
      ...(coupon ? { coupon } : {}),
    },
    ecommerceData: {
      currencyCode: 'RUB',
      purchase: {
        actionField: {
          ...(orderId ? { id: orderId } : {}),
          ...(coupon ? { coupon } : {}),
          revenue,
        },
        products,
      },
    },
  };
}

export function trackPurchase({
  orderId,
  goalParams,
  ecommerceData,
  recommendationExperiment,
}: ReturnType<typeof buildPurchasePayload>) {
  if (
    typeof window === 'undefined' ||
    isIsolatedSite() ||
    isTrackingRestrictedPage(window.location?.pathname)
  )
    return false;

  const normalizedOrderId = normalizeId(
    orderId || ecommerceData?.purchase?.actionField?.id
  );
  const normalizedRevenue = normalizeMoney(
    ecommerceData?.purchase?.actionField?.revenue ?? goalParams?.revenue
  );
  const safeGoalParams: GoalParams = isObj(goalParams) ? goalParams : {};
  const safeEcommerceData = isObj(ecommerceData) ? ecommerceData : null;
  const finalGoalParams = {
    ...safeGoalParams,
    ...(normalizedOrderId
      ? { id: normalizedOrderId, order_id: normalizedOrderId }
      : {}),
    revenue: normalizedRevenue,
  };
  const finalEcommerceData = safeEcommerceData
    ? {
        ...safeEcommerceData,
        purchase: {
          ...(isObj(safeEcommerceData.purchase)
            ? safeEcommerceData.purchase
            : {}),
          actionField: {
            ...(isObj(safeEcommerceData?.purchase?.actionField)
              ? safeEcommerceData.purchase.actionField
              : {}),
            ...(normalizedOrderId ? { id: normalizedOrderId } : {}),
            revenue: normalizedRevenue,
          },
        },
      }
    : null;

  const pointId = Number(safeGoalParams.point_id);
  if (!claimOrderEvent('purchase', pointId, normalizedOrderId)) return false;

  trackTelegram('purchase');
  trackUmami(
    'purchase',
    {
      ...finalGoalParams,
      ...orderCheckoutData(pointId, normalizedOrderId),
      ...validRecommendationExperiment(recommendationExperiment),
    },
    { onTrackerLoad: true }
  );

  try {
    const city = getCurrentCity();
    if (city === 'togliatti') vkTmrReachGoal('zakaz_oplata', { city });
    runWhenYmReady(() => {
      sendYm(MAIN_COUNTER_ID, 'reachGoal', 'purchase', finalGoalParams);

      const cityCounterId = getCityCounterId(city);
      if (cityCounterId) {
        sendYm(cityCounterId, 'reachGoal', 'purchase', finalGoalParams);
      }
    });

    const dataLayer = getDataLayer();
    if (dataLayer && finalEcommerceData) {
      dataLayer.push({ ecommerce: finalEcommerceData });
    }
  } catch (e) {
    console.warn('YM trackPurchase error:', e);
  }

  return true;
}

// Привязка внутреннего ID пользователя к сессии Метрики.
// Вызывать только когда пользователь авторизован и id реально известен.
// Нужно вызвать для основного и городского счётчика, чтобы события в отчётах связывались с одним id.
export function setUserIdAll(userId: string | number, isCurrent = () => true) {
  if (typeof window === 'undefined') return;

  const uid =
    userId === null || userId === undefined ? '' : String(userId).trim();
  if (!uid) return;

  try {
    runWhenYmReady(() => {
      if (!isCurrent()) return;
      const counters = getActiveCounterIds();
      const userParams = { UserID: uid };

      counters.forEach((counterId) => {
        sendYm(counterId, 'userParams', userParams);
      });

      if (window.__JACO_YM_USER_ID_TIMER) {
        window.clearTimeout(window.__JACO_YM_USER_ID_TIMER);
      }

      window.__JACO_YM_USER_ID_TIMER = window.setTimeout(() => {
        if (!isCurrent()) return;
        counters.forEach((counterId) => {
          sendYm(counterId, 'setUserID', uid);
        });
      }, USER_ID_SYNC_DELAY_MS);
    });
  } catch (e) {
    console.warn('YM setUserID error:', e);
  }
}
