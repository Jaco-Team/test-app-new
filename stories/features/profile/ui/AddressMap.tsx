import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { locations } from '@stories/entities/contacts/model/locations';
import { streets } from '@stories/entities/profile/model/demo';

const AddressMapCanvas = lazy(() => import('./AddressMapCanvas'));

// Контуры взяты из снимка зон доставки. Положение кнопок на офлайн-схеме условное.
function outlines(city: string) {
  const zones = locations(city).points.flatMap(point => point.zones);
  const coords = zones.flat();
  const lat = coords.map(([x]) => x);
  const lon = coords.map(([, y]) => y);
  const north = Math.max(...lat);
  const west = Math.min(...lon);
  const width = Math.max(...lon) - west;
  const height = north - Math.min(...lat);
  return zones.map(zone => zone.map(([x, y]) =>
    [20 + 360 * (y - west) / width, 20 + 360 * (north - x) / height].join(',')
  ).join(' '));
}

export function AddressMap({ city, street, onSelect, onlineMap = true }: {
  onlineMap?: boolean;
  city: string; street: string; onSelect: (street: string) => void;
}) {
  const zones = useMemo(() => outlines(city), [city]);
  const options = streets[city] ?? [];
  const [unavailable, setUnavailable] = useState(false);
  const offline = useCallback(() => setUnavailable(true), []);
  if (onlineMap && import.meta.env.MODE !== 'test' && !unavailable && process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP) {
    // В геокодер передаётся только дом из фиксированного списка демо, без полей пользователя.
    const house = options.find(option => option === street);
    return <Suspense fallback={<p role="status">Загружаем карту…</p>}>
      <AddressMapCanvas key={city} city={city} house={house} onUnavailable={offline} />
    </Suspense>;
  }
  return <div className="delivery-scheme" role="group" aria-label="Выберите адрес на схеме">
    <svg viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">
      <rect width="400" height="400" fill="#e7e5df" />
      <path d="M0 0H120L78 182H0ZM255 285H400V400H277Z" fill="#c4e3b4" />
      <path d="M0 285L400 190M100 0L180 400M290 0L247 400M0 115L400 112M0 330L400 270" stroke="#fff" strokeWidth="13" fill="none" />
      <path d="M45 0L0 225M331 0L382 400M0 30H400M0 187L400 150M0 395L400 293" stroke="#fff" strokeWidth="6" fill="none" />
      {zones.map((points, index) => <polygon key={index} points={points} fill="#35b250" fillOpacity={.15}
        stroke="#35b250" strokeWidth={3} />)}
    </svg>
    {options.map((label, index) => <button key={label} type="button" aria-pressed={street === label}
      style={{ left: index % 2 ? '55%' : '7%', top: index < 2 ? '26%' : '68%' }}
      onClick={() => onSelect(label)}>
      {street === label && <img alt="" src="/Frame.png" width={35} height={50} />}
      {label}
    </button>)}
  </div>;
}
