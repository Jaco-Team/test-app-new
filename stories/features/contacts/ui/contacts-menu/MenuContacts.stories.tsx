import { expect, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import {
  type Cafe,
  cities,
  locations,
} from '@stories/entities/contacts/model/locations';
import { MenuContacts } from '@/storefront/features/contacts/ui/contacts-menu/MenuContacts';

function MenuPreview() {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const [selected, select] = useState<Cafe>();
  const [city, setCity] = useState('Тольятти');
  const [showZones, toggle] = useState(true);
  return (
    <div className="store-contacts">
      <div className={mobile ? 'ContactsMobile' : 'Contact_'}>
        <MenuContacts
          city={city}
          cities={cities}
          title={locations(city).title}
          cafes={locations(city).points}
          selected={selected}
          showZones={showZones}
          onSelect={select}
          onCityChange={(name) => {
            setCity(name);
            select(undefined);
          }}
          onToggle={() => toggle(!showZones)}
        />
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
export const Default: Story = {
  name: 'Адреса кафе',
  play: async ({ canvas, canvasElement, userEvent }) => {
    const open = canvas.queryByRole('button', { name: 'Выберите кафе' });
    if (open) await userEvent.click(open);
    const list = await within(canvasElement.ownerDocument.body).findByRole(
      'list'
    );
    const items = within(list).getAllByRole('listitem');
    await expect(items).toHaveLength(locations('Тольятти').points.length);
    for (const item of items) {
      await expect(item.parentElement).toBe(list);
      await expect(within(item).getByRole('button').tagName).toBe('BUTTON');
    }
    const first = within(items[0]).getByRole('button');
    first.focus();
    await userEvent.keyboard('{Enter}');
    if (open)
      await expect(open).toHaveTextContent(
        locations('Тольятти').points[0].addr
      );
    else await expect(first).toHaveAttribute('aria-pressed', 'true');
  },
};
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
