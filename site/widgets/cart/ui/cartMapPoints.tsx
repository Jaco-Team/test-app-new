import { useRef, useEffect } from 'react';

import { PickupMapView } from '@stories/features/checkout/ui/home-fields/PickupMapView';

import { useCartStore, useCitiesStore } from '@/site/entities/session';

import { YMaps, Map, Placemark } from '@pbe/react-yandex-maps';

import { roboto } from '@/site/shared/ui/Font';
import { ensureYMapsLoaded } from '@/site/shared/lib/yandexMapsLoader';

export default function CartMapPoints() {
  const ref = useRef<ymaps.Map>(null);

  const [
    openMapPoints,
    setActiveCartMap,
    orderPic,
    center_map,
    zones,
    changePointClick,
  ] = useCartStore((state) => [
    state.openMapPoints,
    state.setActiveCartMap,
    state.orderPic,
    state.center_map,
    state.zones,
    state.changePointClick,
  ]);
  const [thisCityRu] = useCitiesStore((state) => [state.thisCityRu]);

  useEffect(() => {
    if (openMapPoints) {
      void ensureYMapsLoaded();
    }
  }, [openMapPoints]);

  useEffect(() => {
    if (ref.current && center_map?.center && zones?.[0]?.xy_center_map) {
      ref.current.setCenter([
        zones[0].xy_center_map['latitude'],
        zones[0].xy_center_map['longitude'],
      ]);
    }
  }, [ref, center_map, zones]);

  if (!openMapPoints) return null;
  const close = () => setActiveCartMap(false);
  return (
    <PickupMapView
      className={roboto.variable}
      city={thisCityRu}
      selected={orderPic ? orderPic.name : undefined}
      ready={Boolean(center_map)}
      onClose={close}
      onSelect={close}
    >
      {!center_map ? (
        <div role="status">Загружаем карту…</div>
      ) : (
        <div
          style={{
            minHeight: '80.34188034188vw',
            width: '100%',
            marginBottom: '6.8376068376068vw',
          }}
        >
          <YMaps
            query={{
              lang: 'ru_RU',
              apikey: process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP,
            }}
          >
            <Map
              defaultState={center_map}
              instanceRef={(map) => {
                ref.current = map;
              }}
              width="100%"
              height="100%"
              style={{ minHeight: '80.34188034188vw' }}
            >
              {zones?.map(
                (point, key) =>
                  point.xy_point && (
                    <Placemark
                      key={key}
                      geometry={[
                        point.xy_point.latitude,
                        point.xy_point.longitude,
                      ]}
                      options={{
                        iconLayout: point.image,
                        iconImageHref: '/Favikon.png',
                        iconImageSize: [65, 65],
                        iconImageOffset: [-12, -20],
                      }}
                      onClick={() => {
                        if (point.addr) changePointClick(point.addr);
                      }}
                    />
                  )
              )}
            </Map>
          </YMaps>
        </div>
      )}
    </PickupMapView>
  );
}
