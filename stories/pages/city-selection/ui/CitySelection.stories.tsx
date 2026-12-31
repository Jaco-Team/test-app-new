import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { CitySelection } from './CitySelection';

const meta = {
  title: 'Страницы / Выбор города',
  component: CitySelection,
  args: { onSelect: fn(), onPolicy: fn() },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof CitySelection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Accepted: Story = { name: 'Уведомление уже закрыто', args: { showCookie: false } };
export const Select: Story = {
  name: 'Согласие и выбор города',
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Согласен' }));
    await expect(canvas.queryByRole('button', { name: 'Согласен' })).toBeNull();
    await userEvent.click(canvas.getByRole('link', { name: /^Тольятти/ }));
    await expect(args.onSelect).toHaveBeenCalledWith('Тольятти');
  },
};
