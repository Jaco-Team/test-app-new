import { useState } from 'react';
import { Box, useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import type { Cafe } from '@/storefront/entities/contacts/model/contacts';
import { MenuContacts } from '@/storefront/features/contacts/ui/contacts-menu/MenuContacts';
import { MapRender } from '@/storefront/widgets/contacts/ui/map/MapRender';
import type { MapProps } from '@/storefront/widgets/contacts/ui/map/model/types';

interface ContactsContentProps extends Omit<
  MapProps,
  'selected' | 'onSelect' | 'onDeselect' | 'showZones'
> {
  title: string;
  city: string;
  cities: string[];
  onCityChange: (city: string) => void;
  onCall?: () => void;
  onRetry?: () => void;
}

export function ContactsContent({
  title,
  city,
  cities,
  onCityChange,
  onCall,
  onRetry,
  cafes,
  ...map
}: ContactsContentProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`);
  const narrow = useMediaQuery(`(max-width: ${BREAKPOINTS.regularMax}px)`);
  const [view, setView] = useState<{
    city: string;
    selected?: string | null;
    showZones: boolean;
  }>({
    city,
    showZones: true,
  });

  // При смене города сбрасываем кафе и зоны, сохраняя кнопку для возврата фокуса.
  if (view.city !== city) setView({ city, showZones: true });

  if (onRetry || !cafes.length) {
    return (
      <div className="store-contacts contacts-unavailable">
        <h1>{title}</h1>
        {onRetry ? (
          <div role="alert">
            Не удалось загрузить список кафе.
            <button type="button" onClick={onRetry}>
              Повторить
            </button>
          </div>
        ) : (
          <p role="status">В этом городе пока нет доступных кафе.</p>
        )}
      </div>
    );
  }
  const props = {
    cafes,
    selected:
      view.selected === undefined && narrow
        ? cafes[0]
        : cafes.find((cafe) => cafe.addr === view.selected),
    onSelect: (selected: Cafe) => setView({ ...view, selected: selected.addr }),
    showZones: view.showZones,
  };
  const menu = (
    <MenuContacts
      {...props}
      city={city}
      title={title}
      cities={cities}
      onCall={onCall}
      onToggle={() => setView({ ...view, showZones: !view.showZones })}
      onCityChange={onCityChange}
    />
  );

  return (
    <div className="store-contacts" lang="ru">
      <Box className={mobile ? 'ContactsMobile' : 'Contact_'}>
        {!mobile && menu}
        <MapRender
          key={city}
          {...props}
          {...map}
          onDeselect={() => setView({ ...view, selected: null })}
        />
        {mobile && menu}
      </Box>
    </div>
  );
}
