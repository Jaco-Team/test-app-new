import type { DeliveryPorts } from './ports';
import { freeDeliveryFlag } from './cartTotals';
import { calculateCart } from './cartCalculation';
import { clearedSchedule, isValidOrderComment } from './cartForm';
import dayjs from 'dayjs';
import { orderCityTime } from '@/site/shared/lib/orderCityTime';
import { getDeviceMode } from '@/site/shared/lib/breakpoints';
import { api, type ApiStatus } from '@/site/shared/api/client';
import {
  captureMapStateIssue,
  getStreetMapCenterFromJson,
  withYMapsReady,
} from './maps';
import { showCheckoutApiError } from './status';
import type { Address, LocationPoint, OrderTime } from './contracts';
import type { CartContext, CartState } from './cart';

function addressChanged(before: Address | null, after: Address | null) {
  if (!before || !after) return before !== after;
  return (['id', 'point_id', 'street', 'home', 'kv', 'pd'] as const).some(
    (field) => String(before[field] ?? '') !== String(after[field] ?? '')
  );
}

function scheduleCart(items: CartState['items']) {
  return JSON.stringify(
    items.map((item) => ({
      id: item.id ?? item.item_id,
      item_id: item.id ?? item.item_id,
      count: item.count,
    }))
  );
}

export function createCartDelivery({
  set,
  get,
  stores,
}: CartContext<DeliveryPorts>) {
  let dateRequestId = 0;
  let timesPredRequestId = 0;
  let timesPredPending: {
    key: string;
    promise: Promise<void | 'error'>;
  } | null = null;

  function saveLocation(
    changed: boolean,
    values: Partial<CartState>,
    touch: boolean
  ) {
    if (changed) {
      dateRequestId++;
      timesPredRequestId++;
      timesPredPending = null;
    }
    const state = get();
    const updates = changed ? { ...values, ...clearedSchedule } : values;
    const prices =
      changed && state.promoInfo
        ? calculateCart({ ...state, ...updates }, 'local')
        : {};
    set({ ...updates, ...prices });
    get().setCartLocalStorage({ touch });
  }

  function chooseAddress(orderAddr: Address | null, touch: boolean) {
    const state = get();
    const previous = state.orderAddr;
    const changed = addressChanged(previous, orderAddr);
    const hint = orderAddr?.comment ?? '';
    const useHint =
      (changed && !state.comment) ||
      (previous?.comment && state.comment === previous.comment);
    saveLocation(
      state.typeOrder === 'dev' && changed,
      {
        orderAddr,
        summDiv: state.typeOrder === 'dev' ? (orderAddr?.sum_div ?? 0) : 0,
        free_drive: freeDeliveryFlag(state, orderAddr?.free_drive ?? 0),
        ...(useHint && { comment: isValidOrderComment(hint) ? hint : '' }),
      },
      touch
    );
  }

  function choosePoint(orderPic: LocationPoint | null, touch: boolean) {
    const previous = get().orderPic || null;
    const changed = String(previous?.id) !== String(orderPic?.id);
    saveLocation(get().typeOrder === 'pic' && changed, { orderPic }, touch);
  }

  return {
    removeDeliveryAddress: (id) => {
      const { addrList, orderAddr } = get();
      set({
        addrList: addrList.filter((item) => String(item.id) !== String(id)),
      });
      if (orderAddr && String(orderAddr.id) === String(id))
        get().setAddrDiv(null);
    },
    // выбрать адрес доставки
    setAddrDiv: (orderAddr) => chooseAddress(orderAddr, true),

    // выбрать точку
    setPoint: (orderPic) => choosePoint(orderPic, true),

    // открытие/закрытие карты с выбором точек в Корзине мобильной версии
    setActiveCartMap: (active) => {
      set({ openMapPoints: active });
    },

    // открытие/закрытие меню Корзины c выбором даты/времени доставки в мобильной версии
    setActiveDataTimePicker: (active) => {
      set({ openDataTimePicker: active });
    },

    loadPointList: async () => {
      const city = stores.cities.getState().thisCity || '';
      const requestId = get().pointListRequestId + 1;
      set({
        pointListRequestId: requestId,
        pointListLoadState: 'loading',
        pointList:
          get().pointListCity === city && Array.isArray(get().pointList)
            ? get().pointList
            : [],
        pointListCity: city,
      });
      let json;
      try {
        json = await api('cart', { type: 'get_point_list', city_id: city });
      } catch {
        json = null;
      }
      if (
        get().pointListRequestId !== requestId ||
        (stores.cities.getState().thisCity || '') !== city
      )
        return false;
      if (json?.st === false || !Array.isArray(json?.points)) {
        set({ pointListLoadState: 'error' });
        showCheckoutApiError(
          stores,
          json,
          'Не удалось загрузить список кафе. Проверьте интернет и попробуйте ещё раз.'
        );
        return false;
      }
      set({
        pointList: json.points,
        pointListCity: city,
        pointListLoadState: 'ready',
      });
      return true;
    },

    // Подменю оплаты и времени не требуют повторной загрузки списка кафе.
    setActiveMenuCart: async (active, nameList) => {
      set({ openMenuCart: active, nameList });
      if (active && nameList === 'point') await get().loadPointList();
      if (!active) set({ pointListRequestId: get().pointListRequestId + 1 });
    },

    // Ответ запроса обновляет данные, но не открывает уже закрытое окно.
    setActiveModalBasket: async (active) => {
      set({ openModalBasket: active });
      if (active) await get().loadPointList();
      else set({ pointListRequestId: get().pointListRequestId + 1 });
    },

    // получение дат заказа в оформлении заказа
    getDataPred: async () => {
      const requestId = ++dateRequestId;
      const { cartMapRevision, typeOrder } = get();
      const data = {
        type: 'get_date_pred' as const,
      };

      const json = await api('cart', data);
      if (
        requestId !== dateRequestId ||
        get().cartMapRevision !== cartMapRevision ||
        get().typeOrder !== typeOrder
      )
        return;

      if (!Array.isArray(json)) {
        showCheckoutApiError(
          stores,
          json,
          'Не удалось загрузить даты заказа. Проверьте интернет и попробуйте еще раз.'
        );
        set({ datePreOrder: [], timePreOrder: [] });
        return 'error' as const;
      }

      const dates = json.map((date) => {
        if (date.text !== 'Сегодня' && date.text !== 'Завтра') {
          return {
            ...date,
            text: dayjs(date.text)
              .locale('ru')
              .format('DD MMM')
              .replace('.', ''),
          };
        }
        return date;
      });

      set({ datePreOrder: dates });
    },

    // получение времени заказа в оформлении заказа
    getTimesPred: (point_id, date) => {
      const pointId = point_id ?? get().point_id;
      const { typeOrder } = get();
      const type_order = typeOrder === 'pic' ? 1 : 0;
      const cartJson = scheduleCart(get().items);

      const { date: today, tomorrow } = orderCityTime();
      const setDate = date ?? today;
      const revision = get().cartMapRevision;
      const key = [revision, pointId, setDate, type_order, cartJson].join('|');

      // Такой же запрос ещё выполняется — второй не отправляем.
      if (timesPredPending?.key === key) return timesPredPending.promise;

      timesPredRequestId += 1;
      const requestId = timesPredRequestId;
      // Количество блюд могло измениться и без нового запроса расписания.
      const isCurrent = () =>
        timesPredRequestId === requestId &&
        get().cartMapRevision === revision &&
        get().typeOrder === typeOrder &&
        scheduleCart(get().items) === cartJson;

      const loadTimes = async (day: string) => {
        const data = {
          type: 'get_times_pred' as const,
          date: day,
          point_id: pointId ?? undefined,
          type_order,
          cart: cartJson,
        };

        let json = await api('cart', data);

        // Отказ бэкенда — обычно разовый сбой его связи с сервисом очереди,
        // поэтому один раз повторяем. Сетевые сбои повторяет сам api().
        if (!Array.isArray(json) && !json?.transport_error && isCurrent()) {
          json = await api('cart', data);
        }

        return json;
      };

      const reject = (
        json: ApiStatus,
        values: Pick<Partial<CartState>, 'point_id'> = {}
      ) => {
        showCheckoutApiError(
          stores,
          json,
          json?.st === false
            ? 'Не удалось загрузить время заказа.'
            : 'Не удалось загрузить время заказа. Проверьте интернет и попробуйте еще раз.'
        );
        set({ timePreOrder: [], ...values });
        return 'error' as const;
      };

      const withoutNearest = (times: OrderTime[]) =>
        times.filter((time) => time.name !== 'В ближайшее время');

      const run = async () => {
        let json = await loadTimes(setDate);

        if (!isCurrent()) return;

        if (!Array.isArray(json)) {
          return reject(json);
        }

        json = withoutNearest(json);

        if (setDate !== today || json.length > 0) {
          set({ timePreOrder: json, point_id: pointId });
          return;
        }

        // На сегодня слотов нет: показываем завтрашние и убираем «Сегодня» из дат.
        json = await loadTimes(tomorrow);

        if (!isCurrent()) return;

        if (!Array.isArray(json)) {
          return reject(json, { point_id: pointId });
        }

        let datePreOrder = get().datePreOrder;
        datePreOrder = Array.isArray(datePreOrder)
          ? datePreOrder.filter((day) => day.text !== 'Сегодня')
          : [];

        set({
          timePreOrder: withoutNearest(json),
          point_id: pointId,
          datePreOrder,
        });
      };

      const promise = run().finally(() => {
        if (timesPredPending?.promise === promise) timesPredPending = null;
      });

      timesPredPending = { key, promise };

      return promise;
    },

    // получение адресов доставки в оформлении заказа
    getMySavedAddr: async (city_id, address) => {
      const token = stores.header.getState().token;
      const city = stores.cities.getState().thisCity;
      if (
        !token ||
        (city &&
          typeof city_id === 'string' &&
          !/^\d+$/.test(city_id) &&
          city_id !== city)
      )
        return;
      const request = Symbol();
      const selected = get().orderAddr;
      set({ addressRequest: request });
      const json = await api('cart', {
        type: 'get_my_saved_addr',
        city_id,
        token,
      }).catch(() => null);
      if (
        get().addressRequest !== request ||
        stores.header.getState().token !== token ||
        stores.cities.getState().thisCity !== city
      )
        return;

      set({ addressRequest: null });
      // Сбой сервиса не равен успешному ответу с пустой адресной книгой.
      if (!Array.isArray(json)) return;
      const active = get().orderAddr;
      const target = active === selected && address ? address : active;
      const found =
        target &&
        json.find((item) =>
          target.id != null
            ? String(item.id) === String(target.id)
            : item.street === target.street &&
              item.home === target.home &&
              (target.kv == null || String(item.kv ?? '') === String(target.kv))
        );
      set({ addrList: json });
      if (found) {
        chooseAddress(found, false);
      } else if (
        active ||
        (!json.length && get().typeOrder === 'dev' && get().summDiv)
      ) {
        chooseAddress(null, false);
      }
    },

    setFreeDrive: (freeDrive) => {
      set({
        free_drive: freeDeliveryFlag(get(), freeDrive),
      });
    },

    // вычисление времени заказа
    resolvePreorderBase: (dto = get().dateTimeOrder) => {
      if (dto && dto.id !== -1 && dto.name !== 'В ближайшее время') {
        const date = String(dto.date ?? '').trim();
        const time = String(dto.id ?? '').trim();
        if (date && /^\d{2}:\d{2}$/.test(time)) return dayjs(date + ' ' + time);
      }
      const now = orderCityTime();
      return dayjs(now.date + ' ' + now.time);
    },

    // получение данных для карты
    getMapCart: async (this_module, city) => {
      if (!city) return false;
      const initialCity = stores.cities.getState().thisCity;
      if (initialCity && initialCity !== city) return false;
      const revision = get().cartMapRevision + 1;
      const current = () =>
        get().cartMapRevision === revision &&
        stores.cities.getState().thisCity === initialCity;
      set({
        cartMapRevision: revision,
        cartMapLoadState: 'loading',
        center_map: null,
        zones: [],
        points: [],
      });
      let json;
      try {
        json = await api(this_module, {
          type: 'get_addr_zone_web' as const,
          city_id: city,
        });
      } catch {
        json = null;
      }
      if (!current()) return false;
      const center = getStreetMapCenterFromJson(json);
      if (
        json?.st === false ||
        !Array.isArray(json?.zones) ||
        !json.zones.length ||
        !Array.isArray(json?.points) ||
        !center
      ) {
        if (!json?.transport_error) {
          captureMapStateIssue('Cart map response is incomplete', {
            source: 'useCartStore.getMapCart',
            city,
            module: this_module,
            hasJson: Boolean(json),
          });
        }

        set({
          cartMapLoadState: 'error',
          center_map: null,
          zones: [],
          points: [],
        });

        return false;
      }
      const validObjects = <T>(items: T[]) =>
        items
          .filter((item) => item && typeof item === 'object')
          .map((item) => ({ ...item, image: 'default#image' }));
      set({
        cartMapLoadState: 'ready',
        center_map: {
          center,
          zoom:
            typeof window !== 'undefined' &&
            getDeviceMode(window.innerWidth) === 'mobile'
              ? 10.6
              : 11.5,
          controls: [],
        },
        zones: validObjects(json.zones),
        points: validObjects(json.points),
      });

      return true;
    },

    // изменение состояния точки по клику на Карте
    changePointClick: (addr, opts = { touch: true }) => {
      let zones = get().zones;
      const pointList = get().pointList;
      const revision = get().cartMapRevision;

      const orderPic = pointList?.find((point) => point.name === addr);
      if (!orderPic) return;

      if (
        !withYMapsReady(
          () => {
            if (get().cartMapRevision !== revision || !get().openMapPoints)
              return;
            const img = window.ymaps.templateLayoutFactory.createClass(
              "<div class='my-img'>" +
                "<img alt='' src='/Favikon.png' />" +
                '</div>'
            );

            zones = zones.map((item) => {
              if (item.addr === addr) {
                item.image = img;
              } else {
                item.image = 'default#image';
              }
              return item;
            });

            set({ zones });
            if (opts.touch !== false) choosePoint(orderPic, true);
          },
          {
            source: 'useCartStore.changePointClick',
            addr,
          }
        )
      ) {
        return;
      }
    },
  } satisfies Partial<CartState>;
}
