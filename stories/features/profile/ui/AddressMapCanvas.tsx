import { useEffect, useState } from 'react';
import type { useYMaps } from '@pbe/react-yandex-maps';
import type ymaps from 'yandex-maps';
import { locations } from '@stories/entities/contacts/model/locations';

import { DeliveryMap } from '@/storefront/features/profile/ui/DeliveryMap';

// Карта из site/features/address/ui/AddressForm.tsx. Вместо ответа check_street используем демоадрес.
export default function AddressMapCanvas({
  city,
  house,
  onUnavailable,
}: {
  city: string;
  house?: string;
  onUnavailable: () => void;
}) {
  const { center, points } = locations(city);
  const [api, setApi] = useState<ReturnType<typeof useYMaps>>();
  const query = house ? city + ', ' + house : '';
  const [pin, setPin] = useState<{ query: string; coordinates: number[] }>();
  const position = query && pin?.query === query ? pin.coordinates : undefined;

  useEffect(() => {
    if (api) return;
    const timer = window.setTimeout(onUnavailable, 8000);
    return () => window.clearTimeout(timer);
  }, [api, onUnavailable]);

  useEffect(() => {
    if (!api || !query) return;
    let active = true;
    api.geocode(query, { results: 1 }).then(
      (result) => {
        if (!active) return;
        const geometry = result.geoObjects.get(0)
          ?.geometry as ymaps.IPointGeometry | null;
        const coordinates = geometry?.getCoordinates();
        if (coordinates) setPin({ query, coordinates });
        else onUnavailable();
      },
      () => {
        if (active) onUnavailable();
      }
    );
    return () => {
      active = false;
    };
  }, [api, query, onUnavailable]);

  return (
    <DeliveryMap
      center={center}
      zoom={position ? 16 : 11}
      zones={points.flatMap((point) => point.zones)}
      position={position}
      onLoad={setApi}
      onUnavailable={onUnavailable}
    />
  );
}
