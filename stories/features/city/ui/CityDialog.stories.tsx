import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { CityDialog } from './CityDialog';

function Example(props: ComponentProps<typeof CityDialog>) {
  const [city, setCity] = useState(props.city);
  const [open, setOpen] = useState(true);
  return open ? (
    <CityDialog {...props} city={city}
      onClose={() => { props.onClose(); setOpen(false); }}
      onCityChange={(name) => { props.onCityChange(name); setCity(name); }} />
  ) : <button type="button" onClick={() => setOpen(true)}>{city}</button>;
}

const meta = {
  title: 'Фичи / Город и адрес / Первый визит',
  component: CityDialog,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти', onClose: fn(), onCityChange: fn() },
  render: (args) => <Example key={args.city} {...args} />,
} satisfies Meta<typeof CityDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Choose: Story = {
  name: 'Выбор другого города',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('button', { name: 'Нет, выберу город' }));
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'Самара' }));
    await expect(args.onCityChange).toHaveBeenCalledWith('Самара');
    await expect(await body.findByRole('button', { name: 'Самара' })).toBeVisible();
  },
};

export const Retry: Story = {
  name: 'Смена города не удалась',
  globals: responsiveStoryGlobals.Tablet,
  args: { onCityChange: fn(async () => false) },
  render: (args) => <CityDialog {...args} />,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('button', { name: 'Нет, выберу город' }));
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'Самара' }));
    await expect(args.onCityChange).toHaveBeenCalledWith('Самара');
    await expect(await body.findByRole('dialog')).toBeVisible();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};
