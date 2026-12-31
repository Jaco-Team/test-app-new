import { productPrice } from '@stories/entities/product/model/productInfo';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { sampleProduct } from '@stories/entities/product/model/fixtures';
import { BoxItemHome } from './BoxItemHome';

const cards = ['40', '41', '168', '42', '29', '47', '33', '48'].map(
  sampleProduct
);

const meta = {
  title: 'Виджеты / Главная / Список товаров',
  component: BoxItemHome,
  args: { cards },
} satisfies Meta<typeof BoxItemHome>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const { name } = cards[1];
    const trigger = canvas.getByRole('button', { name: `Открыть ${name}` });
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog', { name }));
    await userEvent.click(
      dialog.getByRole('button', {
        name: `Добавить ${name} в корзину за ${productPrice(cards[1].price)}`,
      })
    );
    await expect(dialog.getByRole('status')).toHaveTextContent('1');
    await userEvent.keyboard('{Escape}');
    await expect(trigger).toHaveFocus();
    const card = within(canvas.getByRole('article', { name }));
    await expect(card.getByRole('status')).toHaveTextContent('1');
    await userEvent.click(
      card.getByRole('button', { name: `Уменьшить количество ${name}` })
    );
    await expect(card.queryByRole('status')).not.toBeInTheDocument();
  },
};
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
