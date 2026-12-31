import { useEffect, useMemo, useRef, useState } from 'react';
import { YMaps, Map, Placemark, Polygon, ZoomControl } from '@pbe/react-yandex-maps';
import type ymaps from 'yandex-maps';
import type { MapResult } from '@stories/features/contacts/ui/map-search/addresses';
import { locations } from '@stories/entities/contacts/model/locations';
import type { MapProps } from './model/types';

interface CanvasProps extends MapProps {
  result?: MapResult;
  mobile: boolean;
  focus: number[];
  shift: number;
  level: number;
  onUnavailable: () => void;
}

const normalZone = { strokeColor: '#35B250', fillColor: 'rgba(53, 178, 80, 0.15)', strokeWidth: 5 };
const activeZone = { strokeColor: '#DD1A32', fillColor: 'rgba(221, 26, 50, 0.15)', strokeWidth: 5 };
const query = { lang: 'ru_RU' as const, apikey: process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP };

// Разметка и параметры modules/contacts/contactsPC.js и contactsMobile.js.
// Страница управляет выбором кафе, ключ берётся из публичной конфигурации Next.
export default function ContactsMapCanvas({
  city, selected, mobile, focus, shift, showZones, level, onSelect, onUnavailable, result, cafes, onDeselect,
}: CanvasProps) {
  const instance = useRef<ymaps.Map>(undefined);
  const [api, setApi] = useState<typeof ymaps>();
  const { points: defaults } = locations(city);
  const points = cafes ?? defaults;
  const state = useMemo(() => ({
    center: [focus[0], focus[1] + shift], zoom: level, controls: [],
    behaviors: ['drag', 'dblClickZoom', 'rightMouseButtonMagnifier', 'multiTouch'],
  }), [focus, level, shift]);

  useEffect(() => {
    if (api) instance.current?.setCenter(state.center, state.zoom, {
      duration: 700, timingFunction: 'ease-out', checkZoomRange: false,
    });
  }, [api, state]);
  const activeIcon = useMemo(() => api?.templateLayoutFactory.createClass(
    '<div class="my-img"><img alt="" src="/Favikon.png" /></div>'
  ), [api]);

  useEffect(() => {
    if (api) return;
    const timeout = window.setTimeout(onUnavailable, 8000);
    return () => window.clearTimeout(timeout);
  }, [api, onUnavailable]);

  return (
    <div className="contacts-yandex" role="group" aria-label="Яндекс Карты" aria-busy={!api}>
      <YMaps query={query}>
        <Map defaultState={state} instanceRef={instance} width="100%" height="100%"
          modules={['templateLayoutFactory']} onClick={() => onDeselect?.()} onLoad={setApi} onError={onUnavailable}>
          {!mobile && <ZoomControl />}
          {result && <Placemark geometry={result.coord} options={mobile
            ? { preset: 'islands#redStretchyIcon' }
            : { iconLayout: 'default#image', iconImageHref: '/Frame.png', iconImageSize: [35, 50], iconImageOffset: [-15, -50] }}
            properties={mobile ? { iconContent: result.addr } : undefined} />}
          {points.map((point) => (
            <Placemark key={point.addr} geometry={point.coord} options={{
              iconLayout: selected === point && activeIcon ? activeIcon : 'default#image',
              iconImageHref: '/Favikon.png', iconImageSize: [65, 65], iconImageOffset: [-12, -20],
            }} onClick={() => onSelect(point)} />
          ))}
          {showZones && points.flatMap((point) => point.zones.map((zone, index) => (
            <Polygon key={point.addr + index} geometry={[zone]} options={selected === point ? activeZone : normalZone}
              onClick={() => onSelect(point)} />
          )))}
        </Map>
      </YMaps>
    </div>
  );
}
