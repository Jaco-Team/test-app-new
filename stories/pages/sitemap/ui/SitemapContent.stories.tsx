import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { SitemapContent } from './SitemapContent';

const meta = {
  title: 'Страницы/Карта сайта',
  component: SitemapContent,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти', onNavigate: fn() },
  argTypes: { city: { name: 'Город', control: 'select', options: ['Тольятти', 'Самара'] } },
} satisfies Meta<typeof SitemapContent>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: 'Карта сайта' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Сеты' })).toHaveAttribute('href', '/togliatti/menu/sety');
  },
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { city: 'Самара' },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('link', { name: 'Акции' }));
    await expect(args.onNavigate).toHaveBeenCalledWith('/samara/akcii');
    await expect(canvas.getByRole('link', { name: 'Меню' })).toHaveAttribute('href', '/samara/menu');
  },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('link', { name: 'Контакты' }));
    await expect(args.onNavigate).toHaveBeenCalledWith('/togliatti/contacts');
    await userEvent.click(canvas.getByRole('link', { name: 'Амазония сет' }));
    await expect(args.onNavigate).toHaveBeenCalledWith('/togliatti?item=Amazoniia_set');
  },
};

export const Empty: Story = {
  name: 'Без страниц, акций и категорий',
  args: { empty: true },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('link')).toHaveLength(3);
    await expect(canvas.queryByRole('list')).toBeNull();
  },
};
