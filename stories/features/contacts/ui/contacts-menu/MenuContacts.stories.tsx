import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { type Cafe, cities, locations } from '@stories/entities/contacts/model/locations';
import { MenuContacts } from './MenuContacts';

function MenuPreview() {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const [selected, select] = useState<Cafe>();
  const [city, setCity] = useState('Тольятти');
  const [showZones, toggle] = useState(true);
  return (
    <div className="store-contacts">
      <div className={mobile ? 'ContactsMobile' : 'Contact_'}>
        <MenuContacts city={city} cities={cities} title={locations(city).title} cafes={locations(city).points} selected={selected} showZones={showZones} onSelect={select}
          onCityChange={(name) => { setCity(name); select(undefined); }} onToggle={() => toggle(!showZones)} />
      </div>
    </div>
  );
}

const meta = {
  title: 'Фичи/Контакты/Меню',
  component: MenuPreview,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof MenuPreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Адреса кафе' };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };
