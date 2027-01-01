import type { AlertPort } from './ports';
import { getAddressLabel } from '@/site/shared/lib/streetAddress';
import { api } from '@/site/shared/api/client';
import type { Id } from './contracts';
import {
  captureMapStateIssue,
  getStreetMapCenterFromJson,
  withYMapsReady,
} from './maps';
import { showCheckoutApiError } from './status';
import type { ProfileActionContext, ProfileState } from './profile';

function shouldReportMissingStreetMapCenter(streetId?: Id) {
  return Number(streetId) > 0;
}

export function createProfileAddressMap({
  set,
  get,
  stores,
}: ProfileActionContext<AlertPort>) {
  return {
    // открытие/закрытие модалки с указанием адреса в Адресах доставки и при Оформлении заказа
    setActiveAddressModal: async (active, id, city = '') => {
      if (active) {
        set({ openModalAddress: true, streetId: id });
        await get().getMapMobile(id, city);
      } else {
        get().clearAddr();
        set({
          openModalAddress: false,
          streetId: 0,
          chooseAddrStreet_xy: null,
        });
      }
    },

    // карта для модалки выбора адреса доставки в мобильной версии
    getMapMobile: async (id, city = '') => {
      get().clearAddr();
      const initRevision = get().addressInitRevision + 1;
      const requestedCity = city || get().city;
      set({
        addressInitRevision: initRevision,
        active_city: 0,
        addressLoadState: 'loading',
        addressLoadCity: requestedCity,
        zones: [],
        center_map: null,
        allStreets: [],
        cityList: [],
      });
      const initialDraftRevision = get().addressRevision;
      let json;
      try {
        json = await api('profile', {
          type: 'get_data_for_streets' as const,
          city_id: requestedCity,
          street_id: id,
        });
      } catch {
        json = null;
      }
      if (get().addressInitRevision !== initRevision) return false;
      if (
        json?.st === false ||
        !Array.isArray(json?.zones) ||
        !Number(json?.city)
      ) {
        set({ addressLoadState: 'error' });
        showCheckoutApiError(
          stores,
          json,
          'Не удалось загрузить адреса. Проверьте интернет и попробуйте ещё раз.'
        );
        return false;
      }
      const untouched = get().addressRevision === initialDraftRevision;
      const mapCenter = getStreetMapCenterFromJson(json);
      if (!mapCenter && shouldReportMissingStreetMapCenter(id)) {
        captureMapStateIssue(
          'Street map response does not contain map center',
          {
            source: 'useProfileStore.getMapMobile',
            city: requestedCity,
            streetId: id,
            hasThisInfoXy: Boolean(json?.this_info?.xy),
            hasCityCenter: json?.city_center != null,
          }
        );
      }
      set({
        addressLoadState: 'ready',
        allStreets: Array.isArray(json.streets) ? json.streets : [],
        infoAboutAddr: json.this_info ?? null,
        cityList: Array.isArray(json.cities) ? json.cities : [],
        active_city: Number(json.city),
        chooseAddrStreet: untouched ? (json.this_info ?? {}) : {},
        choose_street: untouched ? '' : get().choose_street,
        addressInput: untouched
          ? getAddressLabel(json.this_info ?? {})
          : get().addressInput,
        addressEntrance: untouched
          ? String(json.this_info?.pd ?? '')
          : get().addressEntrance,
        street_id: untouched ? Number(json.this_info?.street_id ?? 0) : 0,
        addressVerifiedKey: null,
        center_map: mapCenter
          ? { center: mapCenter, zoom: 11.5, controls: [] }
          : null,
        zones: json.zones,
      });
      return true;
    },
    closeModalAddr: () => {
      get().clearAddr();
      set({
        isOpenModalAddr: false,
        openModalAddress: false,
      });
    },
    openModalAddr: async (id, city = '') => {
      set({ isOpenModalAddr: true, streetId: id });
      return get().getMapMobile(id, city);
    },
    setMapZone: (zones, city_center) => {
      const map = get().thisMAP;
      if (!map?.geoObjects) {
        captureMapStateIssue('Profile map instance is unavailable', {
          source: 'useProfileStore.setMapZone',
        });
        return;
      }

      if (
        !withYMapsReady(
          () => {
            if (get().thisMAP !== map) return;
            map.geoObjects.removeAll();

            zones.forEach((zone) => {
              if (!zone.zone) return;
              map.geoObjects.add(
                new window.ymaps.Polygon(
                  [zone.zone],
                  {
                    address: '',
                    raion: '',
                  },
                  {
                    fillColor: 'rgba(53, 178, 80, 0.15)',
                    strokeColor: '#35B250',
                    strokeWidth: 5,
                  }
                )
              );
            });

            map.setCenter([city_center[0], city_center[1]], 11);
          },
          {
            source: 'useProfileStore.setMapZone',
          }
        )
      ) {
        return;
      }
    },
    setAddrPoint: (point) => {
      const map = get().thisMAP;
      if (!map?.geoObjects) {
        captureMapStateIssue('Profile map instance is unavailable', {
          source: 'useProfileStore.setAddrPoint',
        });
        return;
      }

      if (
        !withYMapsReady(
          () => {
            if (get().thisMAP !== map) return;
            const objectManager = new window.ymaps.ObjectManager({});

            const json2 = {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  id: -1,
                  geometry: {
                    type: 'Point',
                    coordinates: [point[0], point[1]],
                  },
                },
              ],
            };

            objectManager.objects.options.set({
              iconLayout: 'default#image',
              iconImageHref: '/Frame.png',
            });

            objectManager.add(json2);

            map.geoObjects.add(objectManager);
          },
          {
            source: 'useProfileStore.setAddrPoint',
          }
        )
      ) {
        return;
      }
    },
    delAddrPoint: () => {
      const geoObjects = get().thisMAP?.geoObjects;
      if (!geoObjects) return;
      geoObjects.each(function (object) {
        if (object['geometry'] === null) {
          geoObjects.remove(object);
        }
      });
    },
  } satisfies Partial<ProfileState>;
}
