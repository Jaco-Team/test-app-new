import { textContrast } from '@stories/shared/lib/storybook/textContrast';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { HomeFooter } from './HomeFooter';

const meta = {
  title: 'Виджеты / Главная / Подвал',
  component: HomeFooter,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти', onNavigate: fn() },
} satisfies Meta<typeof HomeFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvas, args, userEvent }) => {
    await expect(
      textContrast(canvas.getByText(/© Жако/))
    ).toBeGreaterThanOrEqual(4.5);
    const contacts = canvas.getByRole('link', { name: 'Контакты' });
    await expect(contacts).toHaveAttribute(
      'href',
      'https://jacofood.ru/togliatti/contacts'
    );
    await userEvent.click(contacts);
    await expect(args.onNavigate).toHaveBeenCalledWith('contacts');
  },
};

export const Tablet: Story = {
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvas }) => {
    await expect(
      textContrast(canvas.getByText(/© Жако/))
    ).toBeGreaterThanOrEqual(4.5);
  },
};

export const Mobile: Story = {
  globals: responsiveStoryGlobals.Mobile,
  args: { city: 'Самара' },
  play: async ({ canvas }) => {
    await expect(
      textContrast(canvas.getByText(/© Жако/))
    ).toBeGreaterThanOrEqual(4.5);
    await expect(
      canvas.getByRole('link', { name: 'Карта сайта' })
    ).toHaveAttribute('href', 'https://jacofood.ru/samara/sitemap');
    await expect(
      canvas.getByRole('link', { name: 'Мы ВКонтакте' })
    ).toHaveAttribute('href', 'https://vk.com/jacofood_smr');
  },
};

export const Arrow: Story = {
  name: 'Кнопка «Наверх» при прокрутке',
  globals: responsiveStoryGlobals.Mobile,
  args: { cartLabel: '1 490 ₽', onCartOpen: fn() },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 'calc(100vh + 96px)', paddingTop: 96 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    canvasElement.ownerDocument.defaultView?.scrollTo({
      top: 96,
      behavior: 'instant',
    });
    const arrow = await canvas.findByRole('button', { name: 'Наверх' });
    const cart = canvas.queryByRole('button', {
      name: 'Открыть корзину, сумма 1 490 ₽',
    });
    if (cart) {
      await userEvent.click(cart);
      await expect(args.onCartOpen).toHaveBeenCalledOnce();
    }
    await userEvent.click(arrow);
    await expect(args.onNavigate).toHaveBeenCalledWith('home');
  },
};
