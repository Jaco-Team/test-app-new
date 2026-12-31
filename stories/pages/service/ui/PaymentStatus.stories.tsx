import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { PaymentStatus } from './PaymentStatus';

const meta = {
  title: 'Страницы / Сервисные / Загрузка оплаты',
  component: PaymentStatus,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof PaymentStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Loading: Story = { name: 'Загрузка', args: { loading: true } };
export const Retry: Story = {
  name: 'Ошибка и повтор',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Повторить' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Загружаем форму оплаты');
    await expect(await canvas.findByRole('alert', {}, { timeout: 3500 })).toBeVisible();
  },
};
