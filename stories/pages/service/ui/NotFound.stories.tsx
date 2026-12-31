import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { NotFound } from './NotFound';

const meta = {
  title: 'Страницы / Сервисные / Страница не найдена',
  component: NotFound,
  args: { goBack: fn(), onHome: fn() },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof NotFound>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Navigation: Story = {
  name: 'Переходы со страницы ошибки',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Назад/ }));
    await expect(args.goBack).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('link', { name: 'На главную' }));
    await expect(args.onHome).toHaveBeenCalledOnce();
  },
};
