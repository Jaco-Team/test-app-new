import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { NotFound } from '@/storefront/pages/service/ui/NotFound';

const meta = {
  title: 'Страницы / Сервисные / Страница не найдена',
  component: NotFound,
  args: { homeHref: '/togliatti', goBack: fn(), onHome: fn() },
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
    const home = canvas.getByRole('link', { name: 'На главную' });
    await expect(home).toHaveAttribute('href', args.homeHref);
    await userEvent.click(home);
    await expect(args.onHome).toHaveBeenCalledOnce();
  },
};
