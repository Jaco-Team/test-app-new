import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { LocationMapMobile } from '@/ui/Icons';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { MapSearch } from '@stories/features/contacts/ui/map-search/MapSearch';
import type { MapResult } from '@stories/features/contacts/ui/map-search/addresses';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { locations, type Cafe } from '@stories/entities/contacts/model/locations';
import type { MapProps } from './model/types';
import './MapRender.scss';

const ContactsMapCanvas = lazy(() => import('./ContactsMapCanvas'));

// Локальная схема в проекции Меркатора. Центр и масштаб — из contactsPC и useContactStore.
function project([lat, lon]: number[]) {
  return [lon, Math.asinh(Math.tan(lat * Math.PI / 180)) * -180 / Math.PI];
}

function viewport(center: number[], zoom: number, shift: number) {
  const scale = 256 * 2 ** zoom / 360;
  const [cx, cy] = project(center);
  return (coord: number[]) => {
    const [u, v] = project(coord);
    return [(u - cx - shift) * scale, (v - cy) * scale];
  };
}

export function MapRender(props: MapProps) {
  const { city, selected, showZones, onSelect, onlineMap, onDeselect, scenario } = props;
  const [unavailable, setUnavailable] = useState(false);
  const offline = useCallback(() => setUnavailable(true), []);
  const connected = onlineMap && !unavailable && Boolean(process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP);
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const tablet = useMediaQuery(`(min-width: ${BREAKPOINTS.regularMin}px) and (max-width: ${BREAKPOINTS.regularMax}px)`, { noSsr: true });
  const [zoom, setZoom] = useState(0);
  const { points: defaults, center } = locations(city);
  const points = props.cafes ?? defaults;
  const [result, setResult] = useState<MapResult>();
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  const [focusAddress, setFocusAddress] = useState(false);
  const target = mobile || focusAddress ? result : undefined;
  const focus = target?.coord ?? selected?.coord ?? center;

  function clearLocation() {
    window.clearTimeout(pending.current);
    setLocating(false);
    setDenied(false);
    setFocusAddress(false);
    if (mobile) setResult(undefined);
  }

  function choose(cafe?: Cafe) {
    clearLocation();
    if (cafe) onSelect(cafe);
    else onDeselect?.();
  }

  function locate() {
    choose();
    setLocating(true);
    pending.current = window.setTimeout(() => {
      setLocating(false);
      if (scenario === 'denied') return setDenied(true);
      // Тестовая позиция вблизи центра схемы. Сайт убирает метку через пять минут.
      setResult({ addr: 'Вы находитесь здесь', coord: [center[0] + .009, center[1] - .015] });
      pending.current = window.setTimeout(() => setResult(undefined), 300000);
    }, 750);
  }
  useEffect(() => {
    // Поиск дома и геопозиция работают на разных макетах карты.
    window.clearTimeout(pending.current);
    setResult(undefined);
    setLocating(false);
    setDenied(false);
    setFocusAddress(false);
  }, [mobile]);
  useEffect(() => {
    if (selected) clearLocation();
  }, [selected]);
  const small = useMediaQuery('(max-width: 600px)', { noSsr: true });
  const level = target ? 11.5 : tablet ? 10.9 : small ? 11 : selected ? 12 : 11.5;
  const shift = tablet && !target ? .08 : 0;
  const position = viewport(focus, level + zoom, shift);
  const [markerX, markerY] = result ? position(result.coord) : [0, 0];
  if (scenario === 'pending') return <div className="contactsMapWrap map-pending" role="status">Загружаем карту…</div>;
  return (
    <div className="contactsMapWrap">
      {!mobile && <MapSearch city={city} onResult={value => {
        setZoom(0);
        setFocusAddress(!!value);
        setResult(value);
      }} />}
      {connected ? (
        <Suspense fallback={<div role="status">Загружаем карту…</div>}>
          <ContactsMapCanvas {...props} onSelect={choose} onDeselect={choose} result={result}
            mobile={mobile} focus={focus} shift={shift} level={level} onUnavailable={offline} />
        </Suspense>
      ) : (
        <div role="group" aria-label="Схема зон доставки" className="cafe-map"
          onClick={event => { if (event.target === event.currentTarget) choose(); }}>
          <svg aria-hidden="true">
            {showZones && points.map((point) => point.zones.map((zone, index) => {
              const color = selected === point ? '#dd1a32' : '#35b250';
              return (
                <polygon key={point.addr + index} points={zone.map((coord) => position(coord).join(',')).join(' ')}
                  strokeWidth={5} stroke={color} fill={color} fillOpacity={.15}
                  onClick={() => choose(point)} />
              );
            }))}
          </svg>
          {points.map((point) => {
            const [x, y] = position(point.coord);
            return (
              <button type="button" key={point.addr} aria-pressed={selected === point} className="cafe-pin"
                aria-label={'Кафе на карте, ' + point.addr} onClick={() => choose(point)}
                style={{ left: `calc(50% + ${x - 12}px)`, top: `calc(50% + ${y - 20}px)` }}>
                <img src="/Favikon.png" alt="" />
                <span>{point.addr}</span>
              </button>
            );
          })}
          {result && <div className="map-result" role="status"
            style={{ left: `calc(50% + ${markerX}px)`, top: `calc(50% + ${markerY}px)` }}>
            {mobile && <span>{result.addr}</span>}
            <img src="/Frame.png" alt={mobile ? '' : result.addr} width={35} height={50} />
          </div>}
          <div className="cafe-zoom">
            <button type="button" aria-label="Увеличить масштаб" disabled={zoom >= 1.5} onClick={() => setZoom(zoom + .5)}>+</button>
            <button type="button" aria-label="Уменьшить масштаб" disabled={zoom <= -1.5} onClick={() => setZoom(zoom - .5)}>−</button>
          </div>
          <a className="cafe-map-link" href={`https://yandex.ru/maps/?ll=${focus[1]},${focus[0]}&z=14&pt=${focus[1]},${focus[0]}`}
            target="_blank" rel="noopener noreferrer">Открыть в Яндекс Картах</a>
        </div>
      )}
      {mobile && <>
        <button type="button" className="ContactsLocation" aria-label="Моё местоположение"
          disabled={locating} onClick={locate}><LocationMapMobile /></button>
        {locating && <div className="map-status" role="status">Определяем местоположение…</div>}
        {denied && <ModalAlert message="Не удалось определить местоположение. Нет доступа к геопозиции."
          onClose={() => setDenied(false)} />}
      </>}
    </div>
  );
}
