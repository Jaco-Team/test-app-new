import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { FormsCatalog } from './FormsCatalog';

const meta = {
  title: 'Дизайн-система / Формы',
  component: FormsCatalog,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof FormsCatalog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Поля и переключатели' };

export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };

export const Interaction: Story = {
  name: 'Проверка ввода',
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('heading', { name: 'Формы' })).toBeVisible();
    const email = canvas.getByRole('textbox', { name: 'Электронная почта' });
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await userEvent.clear(email);
    await userEvent.type(email, 'anna@example.ru');
    await expect(email).toHaveAttribute('aria-invalid', 'false');
    const consent = canvas.getByRole('checkbox', { name: 'Принимаю условия' });
    await userEvent.click(consent);
    await expect(consent).toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'Недоступно' })).toBeDisabled();
    await userEvent.click(consent);
    await userEvent.clear(email);
    await userEvent.type(email, 'anna@');
    email.blur();
    canvas.getByRole('heading', { name: 'Формы' }).scrollIntoView({ block: 'center' });
  },
};
