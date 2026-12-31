import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { sampleProduct } from '../../model/fixtures';
import { ProductSample } from './ProductSample';

const meta = {
  title: 'Сущности / Товар / Цена и количество',
  component: ProductSample,
  args: { item: sampleProduct('33'), initialCount: 0, disabled: false },
  argTypes: {
    initialCount: {
      name: 'Количество',
      control: { type: 'number', min: 0, max: 99 },
    },
    disabled: { name: 'Недоступно' },
    ctaVariant: {
      name: 'Кнопка добавления',
      options: ['control', 'cta_text_price'],
      control: {
        type: 'radio',
        labels: { control: 'Цена', cta_text_price: 'Текст и цена' },
      },
    },
    item: { control: false },
    summary: { table: { disable: true } },
  },
  render: (args) => <ProductSample key={args.initialCount} {...args} />,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof ProductSample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Summary: Story = {
  name: 'Название и состав',
  args: { summary: true, item: sampleProduct('172') },
};
export const Price: Story = {
  name: 'Цена',
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /Добавить/ });
    await expect(button.getAttribute('aria-label')).toContain(
      button.textContent
    );
  },
};
export const TextPrice: Story = {
  name: 'В корзину за … ₽',
  args: { ctaVariant: 'cta_text_price', item: sampleProduct('172') },
  play: async ({ canvas, canvasElement }) => {
    await canvasElement.ownerDocument.fonts.ready;
    const button = canvas.getByRole('button', { name: /Добавить/ });
    await expect(button).toHaveTextContent('В корзину за 1 499 ₽');
    await expect(button.getAttribute('aria-label')?.toLowerCase()).toContain(
      button.textContent?.toLowerCase()
    );
    await expect(button.scrollWidth).toBeLessThanOrEqual(
      button.clientWidth + 1
    );
  },
};
export const Counter: Story = { name: 'Счётчик', args: { initialCount: 1 } };
export const Limit: Story = { name: 'Максимум', args: { initialCount: 99 } };
export const Disabled: Story = {
  name: 'Недоступно',
  args: { initialCount: 1, disabled: true },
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
export const Change: Story = {
  name: 'От цены к счётчику',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Добавить/ }));
    await userEvent.click(canvas.getByRole('button', { name: /Увеличить/ }));
    await expect(canvas.getByRole('status')).toHaveTextContent('2');
    await userEvent.click(canvas.getByRole('button', { name: /Уменьшить/ }));
    await expect(canvas.getByRole('status')).toHaveTextContent('1');
  },
};
