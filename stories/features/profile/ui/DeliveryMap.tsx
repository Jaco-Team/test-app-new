import { useMemo } from 'react';
import {
  Map,
  Placemark,
  Polygon,
  YMaps,
  type useYMaps,
} from '@pbe/react-yandex-maps';

const query = {
  lang: 'ru_RU' as const,
  apikey: process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP,
};
const zoneStyle = {
  fillColor: 'rgba(53, 178, 80, 0.15)',
  strokeColor: '#35B250',
  strokeWidth: 5,
};
const marker = {
  iconLayout: 'default#image',
  iconImageHref: '/Frame.png',
  iconImageSize: [35, 50],
  iconImageOffset: [-15, -50],
};

export function DeliveryMap({
  center,
  zoom,
  zones,
  position,
  onLoad,
  onUnavailable,
}: {
  center: number[];
  zoom: number;
  zones: number[][][];
  position?: number[];
  onLoad?: (api: ReturnType<typeof useYMaps>) => void;
  onUnavailable?: () => void;
}) {
  const state = useMemo(
    () => ({ center: position ?? center, zoom, controls: [] as string[] }),
    [center, position, zoom]
  );
  return (
    <YMaps query={query}>
      <Map
        width="100%"
        height="100%"
        state={state}
        modules={onLoad ? ['geocode'] : []}
        onLoad={onLoad}
        onError={onUnavailable}
      >
        {zones.map((zone, index) => (
          <Polygon key={index} geometry={[zone]} options={zoneStyle} />
        ))}
        {position && <Placemark geometry={position} options={marker} />}
      </Map>
    </YMaps>
  );
}
