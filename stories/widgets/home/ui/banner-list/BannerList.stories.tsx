import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { BannerList } from './BannerList';
import { banners } from './banners';

const meta = {
  title: 'Виджеты / Главная / Баннеры',
  component: BannerList,
  args: { bannerList: banners },
} satisfies Meta<typeof BannerList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OneImg: Story = {
  name: 'Один баннер',
  args: { bannerList: banners.slice(0, 1) },
};
export const TwoImg: Story = { name: 'Несколько баннеров' };
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };

export const OrderFromBanner: Story = {
  name: 'Условия акции и добавление блюда',
  globals: responsiveStoryGlobals.Mobile,
  args: { bannerList: [banners[0]], onQuantityChange: fn() },
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const opener = canvas.getByRole('button', { name: banners[0].title });
    await userEvent.click(opener);
    const dialog = within(
      await body.findByRole('dialog', { name: banners[0].title })
    );
    await expect(
      dialog.getByRole('heading', { name: 'Состав' })
    ).toBeInTheDocument();
    await userEvent.click(
      dialog.getByRole('button', {
        name: /^Добавить Новогодний сет в корзину за [\d\s]+ ₽$/,
      })
    );
    await expect(args.onQuantityChange).toHaveBeenCalledWith('376', 1);
    await userEvent.click(
      dialog.getByRole('button', {
        name: 'Увеличить количество Новогодний сет',
      })
    );
    await expect(
      dialog.getByLabelText('В корзине Новогодний сет')
    ).toHaveTextContent('2');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(opener).toHaveFocus();
  },
};
