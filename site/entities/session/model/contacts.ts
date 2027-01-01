import { getDeviceMode } from '@/site/shared/lib/breakpoints';
import type { AlertPort } from './ports';
import { api } from '@/site/shared/api/client';
import { reachGoal } from '@/site/shared/analytics/metrika';
import type { StateCreator } from 'zustand';
import { captureMapStateIssue, withYMapsReady } from './maps';
import type {
  LocationPoint,
  PolygonStyle,
  DeliveryZone,
  MapCenter,
} from './contracts';

export interface ContactsState {
  myAddr: LocationPoint[];
  phone: string;
  disable: boolean;
  point: string;
  openModalChoose: boolean;
  location_user: number[] | null;
  zones: DeliveryZone[];
  center_map: MapCenter | null;
  points_zone: DeliveryZone[];
  polygon_options_default: PolygonStyle;
  polygon_options_active: PolygonStyle;
  polygon_options_none: PolygonStyle;
  ya_metrik: Record<string, number>;
  clickPhoneMobile(city: string): void;
  getUserPosition(): void;
  setActiveModalChoose(active: boolean): void;
  getMap(this_module: 'contacts', city: string): Promise<void>;
  choosePointMap(point: string | false): void;
  changePointClick(addr: string): void;
  changePointNotHover(event?: {
    get?(name: string): { getType?(): string };
  }): void;
  disablePointsZone(): void;
}

export function createContactsModel(
  stores: AlertPort
): StateCreator<ContactsState> {
  return (set, get) => ({
    myAddr: [],
    phone: '',
    disable: true,
    point: '',
    openModalChoose: false,
    location_user: null,
    zones: [],
    center_map: null,
    points_zone: [],

    polygon_options_default: {
      fillColor: 'rgba(53, 178, 80, 0.15)',
      strokeColor: '#35B250',
      strokeWidth: 5,
      fillOpacity: 1,
    },
    polygon_options_active: {
      strokeColor: '#DD1A32',
      fillColor: 'rgba(221, 26, 50, 0.15)',
      fillOpacity: 1,
      strokeWidth: 5,
    },
    polygon_options_none: {
      fillColor: '#000000',
      strokeColor: '#000000',
      fillOpacity: 0.001,
      strokeWidth: 0,
    },

    ya_metrik: {
      togliatti: 47085879,
      samara: 47085879,
    },

    // звонок по телефону при клике на телефон на странице Контакты в мобильной версии
    clickPhoneMobile: (city) => {
      window.location.href = `tel:${get()
        .phone.split(/[\s,(),-]+/)
        .join('')}`;

      try {
        reachGoal('call_from_site', { city }, city);
      } catch (error) {
        console.log('clickPhoneMobile', error);
      }
    },

    // получение геопозиции клиента на карте в мобильной версии
    getUserPosition: () => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const { latitude, longitude } = coords;

          set({ location_user: [latitude, longitude] });

          setTimeout(() => {
            set({ location_user: null });
          }, 300000);
        },
        ({ message }) => {
          stores.header
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось определить местоположение. ' + message
            );
        },
        {
          enableHighAccuracy: true,
        }
      );
    },

    // открытие/закрытие карты с выбором точек/городов на странице Адреса в мобильной версии
    setActiveModalChoose: (active) => {
      set({ openModalChoose: active });
    },

    // получение данных для карты
    getMap: async (this_module, city) => {
      if (!city) return;

      //set({ disable: true });

      const data = {
        type: 'get_addr_zone_web' as const,
        city_id: city,
      };

      const json = await api(this_module, data);

      if (json?.transport_error || json?.st === false) {
        return;
      }

      if (!Array.isArray(json?.zones) || !json.zones[0]?.xy_center_map) {
        captureMapStateIssue('Contacts map response does not contain zones', {
          source: 'useContactStore.getMap',
          city,
          module: this_module,
          hasJson: Boolean(json),
        });

        set({
          center_map: null,
          zones: [],
          points_zone: [],
          myAddr: [],
          phone: '',
        });

        return;
      }

      const points_zone: DeliveryZone[] = [];

      json?.zones.map((point) => {
        if (String(point.zone_origin || '').length > 0) {
          points_zone.push({
            zone: JSON.parse(String(point.zone_origin)),
            addr: point.addr,
            options: get().polygon_options_default,
          });
          return point;
        }
      });

      const mobile = getDeviceMode(window.innerWidth) === 'mobile';

      json?.zones?.forEach((point) => (point.image = 'default#image'));

      set({
        center_map: {
          center: [
            json?.zones[0].xy_center_map.latitude,
            json?.zones[0].xy_center_map.longitude,
          ],
          zoom: mobile ? 10.6 : 11.5,
          controls: [],
          behaviors: [
            'drag',
            'dblClickZoom',
            'rightMouseButtonMagnifier',
            'multiTouch',
          ],
        },
        zones: json?.zones,
        points_zone,
        phone: json.zones[0].phone ?? '',
        myAddr: json?.zones?.filter(
          (value, index, self) =>
            index === self.findIndex((t) => t.addr === value.addr)
        ),
      });

      if (mobile) {
        const points = get().myAddr;
        setTimeout(() => {
          if (
            get().myAddr !== points ||
            getDeviceMode(window.innerWidth) !== 'mobile'
          )
            return;
          get().choosePointMap(false);
        }, 300);
      }
    },

    // выбор точки для страницы Контакты в мобильной версии
    choosePointMap: (point) => {
      const pointList = get().myAddr;

      if (point) {
        const pointFind = pointList?.find((item) => item.addr === point);

        set({ openModalChoose: false });

        if (pointFind?.addr) get().changePointClick(pointFind.addr);
      } else {
        const firstPoint = pointList?.[0];

        if (!firstPoint?.addr) {
          captureMapStateIssue('Contacts map has no default point to select', {
            source: 'useContactStore.choosePointMap',
          });
          return;
        }

        get().changePointClick(firstPoint.addr);
      }
    },

    // изменение состояния точки по клику
    changePointClick: (addr) => {
      const disable = get().disable;
      let zones = Array.isArray(get().zones) ? get().zones : [];
      let points_zone = Array.isArray(get().points_zone)
        ? get().points_zone
        : [];
      let myAddr = Array.isArray(get().myAddr) ? get().myAddr : [];

      if (
        !withYMapsReady(
          () => {
            const img = window.ymaps.templateLayoutFactory.createClass(
              "<div class='my-img'>" +
                "<img alt='' src='/Favikon.png' />" +
                '</div>'
            );

            const point = zones.find((item) => item.addr === addr)?.xy_point;
            if (!point) return;
            const center = [point.latitude, point.longitude];

            zones = zones.map((item) => {
              if (item.addr === addr) {
                return { ...item, image: img };
              }
              return { ...item, image: 'default#image' };
            });

            points_zone = points_zone.map((item) => {
              if (disable) {
                return {
                  ...item,
                  options:
                    item.addr === addr
                      ? get().polygon_options_active
                      : get().polygon_options_default,
                };
              }
              return item;
            });

            myAddr = myAddr.map((item) => ({
              ...item,
              color: item.addr === addr ? '#DD1A32' : null,
            }));

            set({
              points_zone,
              zones,
              myAddr,
              point: addr,
              center_map: {
                center,
                zoom: getDeviceMode(window.innerWidth) === 'mobile' ? 11 : 12,
                controls: [],
                behaviors: [
                  'drag',
                  'dblClickZoom',
                  'rightMouseButtonMagnifier',
                  'multiTouch',
                ],
                duration: 1000,
              },
            });
          },
          {
            source: 'useContactStore.changePointClick',
            addr,
          }
        )
      ) {
        return;
      }
    },

    // изменение состояния карты/точек при клике вне точек
    changePointNotHover: (event) => {
      const type = event?.get?.('target')?.getType?.();

      if (type === 'yandex#map') {
        const disable = get().disable;
        const zones = (Array.isArray(get().zones) ? get().zones : []).map(
          (item) => ({ ...item, image: 'default#image' })
        );
        const myAddr = (Array.isArray(get().myAddr) ? get().myAddr : []).map(
          (addr): LocationPoint => ({ ...addr, color: null })
        );
        const points_zone = (
          Array.isArray(get().points_zone) ? get().points_zone : []
        ).map((item) =>
          disable ? { ...item, options: get().polygon_options_default } : item
        );

        set({ myAddr, zones, points_zone });
      }
    },

    // показывать/не показывать границы зон доставки
    disablePointsZone: () => {
      const nextDisable = !get().disable;
      set({ disable: nextDisable });

      const rawPointsZone = get().points_zone;
      if (!Array.isArray(rawPointsZone) || rawPointsZone.length === 0) {
        return;
      }

      const myAddr = get().myAddr;
      const chooseAddr = Array.isArray(myAddr)
        ? myAddr.find((addr) => addr?.color)
        : null;

      const points_zone = rawPointsZone.map((item) => ({
        ...item,
        options: nextDisable
          ? chooseAddr?.addr === item.addr
            ? get().polygon_options_active
            : get().polygon_options_default
          : get().polygon_options_none,
      }));

      set({ points_zone });
    },
  });
}
