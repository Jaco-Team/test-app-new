import { productPrice } from '@stories/entities/product/model/productInfo';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import {
  sampleGroups,
  sampleProduct,
  sampleProductForCdn,
} from '../../model/fixtures';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { ItemHome } from './ItemHome';

const meta = {
  title: 'Сущности / Товар / Карточка',
  component: ItemHome,
  args: {
    ...sampleProduct('221'),
    relations: { catalog: sampleGroups.flatMap((group) => group.items) },
  },
} satisfies Meta<typeof ItemHome>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Фото с CDN',
  args: sampleProductForCdn('298'),
};
export const LocalPhoto: Story = { name: 'Локальное фото' };
export const Active: Story = { name: 'В корзине', args: { count: '1' } };
export const Purchase: Story = {
  name: 'Добавление, удаление и возврат фокуса',
  args: { count: '0' },
  play: async ({ canvas, args, userEvent }) => {
    const add = {
      name: `Добавить ${args.name} в корзину за ${productPrice(args.price)}`,
    };
    await userEvent.click(canvas.getByRole('button', add));
    await expect(
      canvas.getByRole('status', { name: `В корзине ${args.name}` })
    ).toHaveTextContent('1');
    await expect(
      canvas.getByRole('button', { name: `Увеличить количество ${args.name}` })
    ).toHaveFocus();
    await userEvent.click(
      canvas.getByRole('button', { name: `Уменьшить количество ${args.name}` })
    );
    await expect(canvas.queryByRole('status')).toBeNull();
    await expect(canvas.getByRole('button', add)).toHaveFocus();
  },
};
export const Limit: Story = {
  name: 'Предел количества — 99',
  args: { count: '98' },
  play: async ({ canvas, args, userEvent }) => {
    const plus = canvas.getByRole('button', {
      name: `Увеличить количество ${args.name}`,
    });
    await userEvent.click(plus);
    await expect(
      canvas.getByRole('status', { name: `В корзине ${args.name}` })
    ).toHaveTextContent('99');
    await expect(plus).toBeDisabled();
    await expect(
      canvas.getByRole('button', { name: `Уменьшить количество ${args.name}` })
    ).toBeEnabled();
  },
};
export const PlaceholderImg: Story = {
  name: 'Без фото',
  args: { img_app: '' },
};
export const PlaceholderImgActive: Story = {
  name: 'В корзине без фото',
  args: { img_app: '', count: '1' },
};
export const LongText: Story = {
  name: 'Длинное описание',
  args: { ...sampleProduct('63'), rollsData: undefined },
};
export const Badge: Story = { name: 'Новинка', args: { is_new: '1' } };
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
