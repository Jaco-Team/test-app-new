import { useState } from 'react';
import {
  cities,
  cityName,
  locations,
} from '@stories/entities/contacts/model/locations';
import { demoMap } from '@stories/widgets/contacts/ui/map/model/demo';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { ContactsContent } from '@/storefront/pages/contacts/ui/ContactsContent';
import type { ContactsPageProps } from './model/types';
import './ContactsPage.scss';

export function ContactsPage({
  city: initialCity,
  onCityChange,
  onlineMap,
  scenario,
}: ContactsPageProps) {
  const [localCity, setCity] = useState(initialCity);
  const city = cityName(onCityChange ? initialCity : localCity);
  const [retried, retry] = useState(false);
  const [denied, setDenied] = useState(false);
  const { title, center, points } = locations(city);
  const cafes =
    scenario === 'empty'
      ? []
      : scenario !== 'long-list'
        ? points
        : points.map((point, index) =>
            index
              ? point
              : {
                  ...point,
                  addr: 'улица Героя Советского Союза А. Матросова, дом 32, корпус 1',
                }
          );

  return (
    <>
      <ContactsContent
        {...demoMap(city, scenario)}
        city={city}
        cities={cities}
        title={title}
        center={center}
        cafes={cafes}
        onCityChange={onCityChange ?? setCity}
        onlineMap={onlineMap}
        pending={scenario === 'pending'}
        onLocationError={() => setDenied(true)}
        onRetry={
          scenario === 'error' && !retried ? () => retry(true) : undefined
        }
      />
      {denied && (
        <ModalAlert
          message="Не удалось определить местоположение. Нет доступа к геопозиции."
          onClose={() => setDenied(false)}
        />
      )}
    </>
  );
}
