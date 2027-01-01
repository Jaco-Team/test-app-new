import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import {
  locations,
  type Cafe,
} from '@stories/entities/contacts/model/locations';
import '@stories/features/contacts/ui/contacts-menu/MenuContacts.scss';
import { demoMap } from './model/demo';
import { MapRender } from '@/storefront/widgets/contacts/ui/map/MapRender';

function MapPreview({ city, showZones }: { city: string; showZones: boolean }) {
  const [selected, select] = useState<Cafe>();
  const { points, center } = locations(city);
  return (
    <div className="store-contacts">
      <MapRender
        {...demoMap(city)}
        center={center}
        cafes={points}
        onLocationError={() => {}}
        selected={selected}
        showZones={showZones}
        onSelect={select}
      />
    </div>
  );
}

const meta = {
  title: 'Виджеты/Контакты/Карта',
  component: MapPreview,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти', showZones: true },
  render: (args) => <MapPreview key={args.city} {...args} />,
} satisfies Meta<typeof MapPreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Зоны доставки' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
};
