import { CdnImage } from '@/storefront/shared/ui/CdnPicture';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { LocationMapMobile } from '@/storefront/shared/ui/icons/navigation';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { MapSearch } from '@/storefront/features/contacts/ui/map-search/MapSearch';
import type {
  Cafe,
  MapResult,
} from '@/storefront/entities/contacts/model/contacts';
import type { MapProps } from './model/types';

const ContactsMapCanvas = lazy(() => import('./ContactsMapCanvas'));

// Локальная схема в проекции Меркатора. Центр и масштаб — из contactsPC и useContactStore.
function project([lat, lon]: number[]) {
  return [lon, (Math.asinh(Math.tan((lat * Math.PI) / 180)) * -180) / Math.PI];
}

function viewport(center: number[], zoom: number, shift: number) {
  const scale = (256 * 2 ** zoom) / 360;
  const [cx, cy] = project(center);
  return (coord: number[]) => {
    const [u, v] = project(coord);
    return [(u - cx - shift) * scale, (v - cy) * scale];
  };
}

export function MapRender(props: MapProps) {
  const {
    center,
    cafes: points,
    selected,
    showZones,
    onSelect,
    onlineMap,
    onDeselect,
  } = props;
  const [unavailable, setUnavailable] = useState(false);
  const offline = useCallback(() => setUnavailable(true), []);
  const connected =
    onlineMap &&
    !unavailable &&
    Boolean(process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP);
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`);
  const tablet = useMediaQuery(
    `(min-width: ${BREAKPOINTS.regularMin}px) and (max-width: ${BREAKPOINTS.regularMax}px)`
  );
  const [zoom, setZoom] = useState(0);
  const [result, setResult] = useState<MapResult>();
  const [locating, setLocating] = useState(false);
  const locationRequest = useRef(0);
  const pending = useRef<number | undefined>(undefined);
  const [focusAddress, setFocusAddress] = useState(false);
  const target = mobile || focusAddress ? result : undefined;
  const focus = target?.coord ?? selected?.coord ?? center;

  const cancelLookup = useCallback(() => {
    window.clearTimeout(pending.current);
    locationRequest.current++;
  }, []);

  function clearLocation() {
    cancelLookup();
    setLocating(false);
    setFocusAddress(false);
    if (mobile) setResult(undefined);
  }

  function choose(cafe?: Cafe) {
    clearLocation();
    if (cafe) onSelect(cafe);
    else onDeselect?.();
  }

  async function locate() {
    choose();
    const request = locationRequest.current;
    setLocating(true);
    try {
      const coord = await props.locate();
      if (request !== locationRequest.current) return;
      setResult({ addr: 'Вы находитесь здесь', coord });
      pending.current = window.setTimeout(() => setResult(undefined), 300000);
    } catch {
      if (request === locationRequest.current) props.onLocationError();
    } finally {
      if (request === locationRequest.current) setLocating(false);
    }
  }

  // Город меняет ключ карты. При смене макета или кафе сбрасываем фокус до отрисовки.
  const address = selected?.addr;
  const [view, setView] = useState({ mobile, address });
  if (view.mobile !== mobile || view.address !== address) {
    setView({ mobile, address });
    if (view.mobile !== mobile || address) {
      setLocating(false);
      setFocusAddress(false);
      if (view.mobile !== mobile || mobile) setResult(undefined);
    }
  }

  useEffect(() => cancelLookup, [mobile, cancelLookup]);
  useEffect(() => {
    if (address) cancelLookup();
  }, [address, cancelLookup]);
  const small = useMediaQuery('(max-width: 600px)');
  const level = target
    ? 11.5
    : tablet
      ? 10.9
      : small
        ? 11
        : selected
          ? 12
          : 11.5;
  const shift = tablet && !target ? 0.08 : 0;
  const position = viewport(focus, level + zoom, shift);
  const [markerX, markerY] = result ? position(result.coord) : [0, 0];
  if (props.pending)
    return (
      <div className="contactsMapWrap map-pending" role="status">
        Загружаем карту…
      </div>
    );
  return (
    <div className="contactsMapWrap">
      {!mobile && (
        <MapSearch
          suggest={props.suggest}
          onResult={(value) => {
            setZoom(0);
            setFocusAddress(!!value);
            setResult(value);
          }}
        />
      )}
      {connected ? (
        <Suspense fallback={<div role="status">Загружаем карту…</div>}>
          <ContactsMapCanvas
            key={mobile ? 'mobile' : 'wide'}
            {...props}
            onSelect={choose}
            onDeselect={choose}
            result={result}
            mobile={mobile}
            focus={focus}
            shift={shift}
            level={level}
            onUnavailable={offline}
          />
        </Suspense>
      ) : (
        <div
          role="group"
          aria-label="Схема зон доставки"
          className="cafe-map"
          onClick={(event) => {
            if (event.target === event.currentTarget) choose();
          }}
        >
          <svg aria-hidden="true">
            {showZones &&
              points.map((point) =>
                point.zones.map((zone, index) => {
                  const color = selected === point ? '#dd1a32' : '#35b250';
                  return (
                    <polygon
                      key={point.addr + index}
                      points={zone
                        .map((coord) => position(coord).join(','))
                        .join(' ')}
                      strokeWidth={5}
                      stroke={color}
                      fill={color}
                      fillOpacity={0.15}
                      onClick={() => choose(point)}
                    />
                  );
                })
              )}
          </svg>
          {points.map((point) => {
            const [x, y] = position(point.coord);
            return (
              <button
                type="button"
                key={point.addr}
                aria-pressed={selected === point}
                className="cafe-pin"
                aria-label={'Кафе на карте, ' + point.addr}
                onClick={() => choose(point)}
                style={{
                  left: `calc(50% + ${x - 12}px)`,
                  top: `calc(50% + ${y - 20}px)`,
                }}
              >
                <CdnImage src="/Favikon.png" alt="" />
                <span>{point.addr}</span>
              </button>
            );
          })}
          {result && (
            <div
              className="map-result"
              role="status"
              style={{
                left: `calc(50% + ${markerX}px)`,
                top: `calc(50% + ${markerY}px)`,
              }}
            >
              {mobile && <span>{result.addr}</span>}
              <CdnImage
                src="/Frame.png"
                alt={mobile ? '' : result.addr}
                width={35}
                height={50}
              />
            </div>
          )}
          <div className="cafe-zoom">
            <button
              type="button"
              aria-label="Увеличить масштаб"
              disabled={zoom >= 1.5}
              onClick={() => setZoom(zoom + 0.5)}
            >
              +
            </button>
            <button
              type="button"
              aria-label="Уменьшить масштаб"
              disabled={zoom <= -1.5}
              onClick={() => setZoom(zoom - 0.5)}
            >
              −
            </button>
          </div>
          <a
            className="cafe-map-link"
            href={`https://yandex.ru/maps/?ll=${focus[1]},${focus[0]}&z=14&pt=${focus[1]},${focus[0]}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Открыть в Яндекс Картах
          </a>
        </div>
      )}
      {mobile && (
        <>
          <button
            type="button"
            className="ContactsLocation"
            aria-label="Моё местоположение"
            disabled={locating}
            onClick={locate}
          >
            <LocationMapMobile />
          </button>
          {locating && (
            <div className="map-status" role="status">
              Определяем местоположение…
            </div>
          )}
        </>
      )}
    </div>
  );
}
