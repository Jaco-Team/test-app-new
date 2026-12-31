import { useMemo, useState } from 'react';
import { Box, useMediaQuery } from '@mui/material';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { locations, type Cafe } from '@stories/entities/contacts/model/locations';
import { MenuContacts } from '@stories/features/contacts/ui/contacts-menu/MenuContacts';
import { MapRender } from '@stories/widgets/contacts/ui/map/MapRender';
import type { ContactsPageProps } from './model/types';
import './ContactsPage.scss';

export function ContactsContent({ city: initialCity, onCityChange, onlineMap, scenario }: ContactsPageProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const narrow = useMediaQuery(`(max-width: ${BREAKPOINTS.regularMax}px)`, { noSsr: true });
  const [retried, retry] = useState(false);
  const [view, setView] = useState<{ city: string; selected?: Cafe | null; showZones: boolean }>({
    city: initialCity, showZones: true,
  });
  const city = onCityChange ? initialCity : view.city;

  // При смене города из шапки сбрасываем кафе и зоны, сохраняя кнопку для возврата фокуса.
  if (view.city !== city) setView({ city, showZones: true });

  const cafes = useMemo(() => {
    const { points } = locations(city);
    if (scenario !== 'long-list') return points;
    return points.map((point, index) => index ? point :
      { ...point, addr: 'улица Героя Советского Союза А. Матросова, дом 32, корпус 1' });
  }, [city, scenario]);
  const props = {
    city, cafes,
    selected: view.selected === null ? undefined : view.selected ?? (narrow ? cafes[0] : undefined),
    onSelect: (selected: Cafe) => setView({ ...view, selected }),
    showZones: view.showZones,
  };
  if (!cafes.length || (!retried && (scenario === 'empty' || scenario === 'error'))) {
    return <div className="store-contacts contacts-unavailable">
      <h1>{locations(city).title}</h1>
      {scenario === 'error' ? <div role="alert">Не удалось загрузить список кафе.
        <button type="button" onClick={() => retry(true)}>Повторить</button>
      </div> : <p role="status">В этом городе пока нет доступных кафе.</p>}
    </div>;
  }
  const menu = <MenuContacts {...props} onToggle={() => setView({ ...view, showZones: !view.showZones })}
    onCityChange={onCityChange ?? ((name) => setView({ city: name, showZones: true }))} />;

  return (
    <div className="store-contacts" lang="ru">
      <Box className={mobile ? 'ContactsMobile' : 'Contact_'}>
        {!mobile && menu}
        <MapRender key={city} {...props} onlineMap={onlineMap} scenario={scenario}
          onDeselect={() => setView({ ...view, selected: null })} />
        {mobile && menu}
      </Box>
    </div>
  );
}
