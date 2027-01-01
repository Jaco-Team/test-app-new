import { useState, useEffect } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import { waitForYMapsReady } from '@/storefront/shared/lib/waitForYMapsReady';

import { PickupMapView } from '@/storefront/features/checkout/ui/home-fields/PickupMapView';

import { useCartStore, useCitiesStore } from '@/site/entities/session';

import { YMaps, Map, Placemark } from '@pbe/react-yandex-maps';

import { roboto } from '@/storefront/shared/ui/Font';
import { ensureYMapsLoaded } from '@/site/shared/lib/yandexMapsLoader';
import { getDeliveryCoordinates } from '@/site/shared/lib/streetAddress';

export default function CartMapPoints() {
  const [sdk, setSdk] = useState<'loading' | 'ready' | 'error'>('loading');
  const mobile = useHomeMobileLayout();

  const [
    openMapPoints,
    setActiveCartMap,
    orderPic,
    center_map,
    zones,
    changePointClick,
    cartMapLoadState,
    getMapCart,
    setActiveMenuCart,
    pointList,
  ] = useCartStore((state) => [
    state.openMapPoints,
    state.setActiveCartMap,
    state.orderPic,
    state.center_map,
    state.zones,
    state.changePointClick,
    state.cartMapLoadState,
    state.getMapCart,
    state.setActiveMenuCart,
    state.pointList,
  ]);
  const [thisCityRu, city] = useCitiesStore((state) => [
    state.thisCityRu,
    state.thisCity,
  ]);
  const markers = zones.flatMap(({ addr, xy_point, image }) => {
    if (!addr || !xy_point) return [];
    const geometry = getDeliveryCoordinates({
      xy: [xy_point.latitude, xy_point.longitude],
    });
    const listed = pointList.some(
      (point) => point.name_ru === thisCityRu && point.name === addr
    );
    return listed && geometry ? [{ addr, geometry, image }] : [];
  });
  const selected =
    orderPic && markers.some((marker) => marker.addr === orderPic.name)
      ? orderPic.name
      : undefined;
  const hasMap =
    cartMapLoadState === 'ready' && !!center_map && markers.length > 0;
  const failed = cartMapLoadState !== 'loading' && (!hasMap || sdk === 'error');
  const ready = hasMap && sdk === 'ready';

  useEffect(() => {
    if (openMapPoints && !mobile) setActiveCartMap(false);
  }, [openMapPoints, mobile, setActiveCartMap]);

  useEffect(() => {
    if (!openMapPoints || !mobile || !hasMap || sdk !== 'loading') return;
    let active = true;
    void ensureYMapsLoaded();
    void waitForYMapsReady().then((loaded) => {
      if (active) setSdk(loaded ? 'ready' : 'error');
    });
    return () => {
      active = false;
    };
  }, [openMapPoints, mobile, hasMap, sdk]);

  useEffect(() => {
    if (openMapPoints && ready && selected) {
      changePointClick(selected, { touch: false });
    }
  }, [openMapPoints, ready, selected, changePointClick]);

  if (!openMapPoints || !mobile) return null;
  const close = () => setActiveCartMap(false);
  return (
    <PickupMapView
      className={roboto.variable}
      city={thisCityRu}
      selected={selected}
      ready={ready}
      onClose={close}
      onSelect={close}
    >
      <div className="pickupMapContent">
        {failed ? (
          <>
            <div role="alert">Не удалось загрузить карту кафе.</div>
            <Button
              onClick={() => {
                setSdk('loading');
                if (!hasMap && city) void getMapCart('contacts', city);
              }}
            >
              Повторить загрузку карты
            </Button>
          </>
        ) : !ready || !center_map ? (
          <div role="status">Загружаем карту…</div>
        ) : (
          <YMaps
            query={{
              lang: 'ru_RU',
              apikey: process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP,
            }}
          >
            <Map
              defaultState={center_map}
              width="100%"
              height="100%"
              onError={() => setSdk('error')}
            >
              {markers.map((point, index) => (
                <Placemark
                  key={point.addr + '-' + index}
                  geometry={point.geometry}
                  options={{
                    iconLayout: point.image,
                    iconImageHref: '/Favikon.png',
                    iconImageSize: [65, 65],
                    iconImageOffset: [-12, -20],
                  }}
                  onClick={() => changePointClick(point.addr)}
                />
              ))}
            </Map>
          </YMaps>
        )}
      </div>
      <Button
        onClick={() => {
          close();
          void setActiveMenuCart(true, 'point');
        }}
      >
        Выбрать кафе из списка
      </Button>
    </PickupMapView>
  );
}
