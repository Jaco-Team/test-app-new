import { useEffect, useMemo, useState } from 'react';
import { Map, Placemark, Polygon, YMaps, type useYMaps } from '@pbe/react-yandex-maps';
import type ymaps from 'yandex-maps';
import { locations } from '@stories/entities/contacts/model/locations';

const query = { lang: 'ru_RU' as const, apikey: process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP };
const zoneStyle = { fillColor: 'rgba(53, 178, 80, 0.15)', strokeColor: '#35B250', strokeWidth: 5 };
const marker = {
  iconLayout: 'default#image', iconImageHref: '/Frame.png', iconImageSize: [35, 50], iconImageOffset: [-15, -50],
};

// Карта из modules/profile/profile/modalAddr.jsx. Вместо ответа check_street используем демоадрес.
export default function AddressMapCanvas({ city, house, onUnavailable }: {
  city: string; house?: string; onUnavailable: () => void;
}) {
  const { center, points } = locations(city);
  const [api, setApi] = useState<ReturnType<typeof useYMaps>>();
  const [position, setPosition] = useState<number[]>();

  useEffect(() => {
    if (api) return;
    const timer = window.setTimeout(onUnavailable, 8000);
    return () => window.clearTimeout(timer);
  }, [api, onUnavailable]);

  useEffect(() => {
    setPosition(undefined);
    if (!api || !house) return;
    let active = true;
    api.geocode(city + ', ' + house, { results: 1 }).then(result => {
      if (!active) return;
      const geometry = result.geoObjects.get(0)?.geometry as ymaps.IPointGeometry | null;
      const coordinates = geometry?.getCoordinates();
      if (coordinates) setPosition(coordinates);
      else onUnavailable();
    }, () => { if (active) onUnavailable(); });
    return () => { active = false; };
  }, [api, city, house, onUnavailable]);

  const state = useMemo(() => ({ center: position ?? center, zoom: position ? 16 : 11 }), [center, position]);
  return <YMaps query={query}>
    <Map width="100%" height="100%" state={state} modules={['geocode']} onLoad={setApi} onError={onUnavailable}>
      {points.flatMap(point => point.zones.map((zone, index) =>
        <Polygon key={point.addr + index} geometry={[zone]} options={zoneStyle} />))}
      {position && <Placemark geometry={position} options={marker} />}
    </Map>
  </YMaps>;
}
