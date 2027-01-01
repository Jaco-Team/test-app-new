import { useMemo, useState } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';
import { PickupMapView } from '@/storefront/features/checkout/ui/home-fields/PickupMapView';
import { locations } from '@stories/entities/contacts/model/locations';
import './CheckoutMap.scss';

export type MapState = 'loading' | 'error' | 'ready';

// Схема работает без геокодера. Метки кафе и зоны из одного снимка, положение адреса условное.
export function CheckoutMap({
  city,
  cafe,
  onSelect,
  address,
  state = 'ready',
}: {
  city: string;
  cafe?: string;
  address?: string;
  onSelect?: (name: string) => void;
  state?: MapState;
}) {
  const shape = useMemo(() => {
    const { points } = locations(city);
    const zones = points.flatMap((point) => point.zones);
    const coords = zones.flat();
    const lat = coords.map(([x]) => x);
    const lon = coords.map(([, y]) => y);
    const north = Math.max(...lat);
    const west = Math.min(...lon);
    const width = Math.max(...lon) - west;
    const height = north - Math.min(...lat);
    const project = ([x, y]: number[]) => [
      10 + (80 * (y - west)) / width,
      10 + (80 * (north - x)) / height,
    ];
    return {
      zones: zones.map((zone) =>
        zone.map((pair) => project(pair).join(',')).join(' ')
      ),
      markers: points.map((point) => ({
        name: point.addr,
        xy: project(point.coord),
      })),
    };
  }, [city]);

  if (state === 'loading')
    return (
      <div className="checkout-map" role="status">
        Загружаем карту…
      </div>
    );
  const selected =
    shape.markers.find((marker) => marker.name === cafe) ?? shape.markers[0];
  return (
    <div
      className="checkout-map"
      role="group"
      aria-label={'Схема кафе, ' + city}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {shape.zones.map((zone, i) => (
          <polygon
            key={i}
            points={zone}
            fill="#35b250"
            fillOpacity=".13"
            stroke="#35b250"
            strokeWidth=".45"
          />
        ))}
      </svg>
      {(onSelect ? shape.markers : [selected]).map(({ name, xy }) => {
        const style = { left: xy[0] + '%', top: xy[1] + '%' };
        return onSelect ? (
          <button
            type="button"
            key={name}
            style={style}
            aria-pressed={name === cafe}
            aria-label={name}
            onClick={() => onSelect(name)}
          >
            <img alt="" src="/Favikon.png" />
          </button>
        ) : (
          <img
            key={name}
            style={style}
            src="/Favikon.png"
            alt={'Кафе ' + name}
          />
        );
      })}
      {address && (
        <img
          className="checkout-map__address"
          src="/Frame.png"
          alt={'Получатель, ' + address}
        />
      )}
    </div>
  );
}

export function PickupMap({
  city,
  cafe,
  status = 'ready',
  onClose,
  onSelect,
}: {
  city: string;
  cafe: string;
  status?: MapState;
  onClose: () => void;
  onSelect: (name: string) => void;
}) {
  const [selected, setSelected] = useState(cafe);
  const [state, setState] = useState(status);
  return (
    <PickupMapView
      city={city}
      selected={selected}
      onClose={onClose}
      ready={state === 'ready'}
      onSelect={() => onSelect(selected)}
    >
      {state === 'error' ? (
        <div className="checkout-map" role="alert">
          Не удалось загрузить список кафе.
          <Button onClick={() => setState('ready')}>Повторить</Button>
        </div>
      ) : (
        <CheckoutMap
          city={city}
          state={state}
          cafe={selected}
          onSelect={setSelected}
        />
      )}
    </PickupMapView>
  );
}
