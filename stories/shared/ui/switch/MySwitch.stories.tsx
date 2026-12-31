import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import { Toggle } from './Toggle';

const meta = {
  title: 'Общие элементы / Переключатели',
  component: Toggle,
  parameters: { layout: 'centered' },
  args: { type: 'auth', checked: false },
  argTypes: {
    type: {
      name: 'Назначение',
      options: ['auth', 'cart', 'subscription', 'address'],
      control: { type: 'select', labels: { auth: 'Вход', cart: 'Доставка', subscription: 'Рассылка', address: 'Домофон' } },
    },
    checked: { name: 'Включён при открытии' },
  },
  render: args => <Toggle key={args.type + args.checked} {...args} />,
} satisfies Meta<typeof Toggle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Auth: Story = { name: 'Вход и регистрация' };
export const Cart: Story = { name: 'Доставка и самовывоз', args: { type: 'cart' } };
export const IOS: Story = { name: 'Подписка на рассылку', args: { type: 'subscription', checked: true } };
export const Address: Story = { name: 'Домофон в адресе доставки', args: { type: 'address' } };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };
export const ChangeDelivery: Story = {
  name: 'Переключение способа получения',
  args: { type: 'cart' },
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvas, userEvent }) => {
    const pickup = canvas.getByRole('switch', { name: 'Самовывоз' });
    await expect(pickup).not.toBeChecked();
    await userEvent.click(pickup);
    await expect(pickup).toBeChecked();
    await userEvent.keyboard('[Space]');
    await expect(pickup).not.toBeChecked();
  },
};
