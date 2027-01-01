import { useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn } from 'storybook/test';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import {
  birthdayPromotion,
  comboPromotion,
  promotions,
} from '../../model/fixtures';
import { BannerFullPC } from '@/storefront/widgets/promotions/ui/promotion-detail/BannerFullPC';
import { usePromotionPreview } from './usePromotionPreview';

const meta = {
  title: 'Виджеты / Акции / Условия акции',
  component: BannerFullPC,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {
    promotion: comboPromotion,
    city: 'Тольятти',
    mobile: false,
    counts: {},
    onApply: fn(() => true),
    onSelect: fn(),
    onQuantityChange: fn(),
    onOpenProduct: fn(),
  },
  argTypes: { mobile: { control: false } },
  render: function Offer(args) {
    const [counts, setCounts] = useState(args.counts);
    const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
      noSsr: true,
    });
    const onQuantityChange = (id: string, n: number) => {
      setCounts((current) => ({ ...current, [id]: n }));
      args.onQuantityChange(id, n);
    };
    const { onOpenProduct, modal } = usePromotionPreview({
      ...args,
      counts,
      onQuantityChange,
    });
    return (
      <div className="story-promotions">
        <div className={mobile ? 'akciiMobile' : 'akciiPC'}>
          <BannerFullPC
            {...args}
            mobile={mobile}
            counts={counts}
            onQuantityChange={onQuantityChange}
            onOpenProduct={(item, gift) => {
              args.onOpenProduct(item, gift);
              onOpenProduct(item, gift);
            }}
          />
          {modal}
        </div>
      </div>
    );
  },
} satisfies Meta<typeof BannerFullPC>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Banner: Story = { name: 'Баннер' };
export const Purchase: Story = {
  name: 'Добавление и удаление товара из состава',
  play: async ({ canvas, userEvent, args }) => {
    const add = { name: /^Добавить Атлантида сет в корзину за [\d\s]+ ₽$/ };
    await userEvent.click(canvas.getByRole('button', add));
    await expect(args.onQuantityChange).toHaveBeenCalledWith('172', 1);
    await expect(
      canvas.getByRole('status', { name: 'В корзине Атлантида сет' })
    ).toHaveTextContent('1');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Уменьшить количество Атлантида сет' })
    );
    await expect(args.onQuantityChange).toHaveBeenLastCalledWith('172', 0);
    await expect(canvas.getByRole('button', add)).toHaveFocus();
  },
};
export const LongText: Story = {
  name: 'Длинное описание и товар в корзине',
  args: {
    promotion: promotions.find(({ slug }) => slug === 'VKUSNO')!,
    counts: { '238': 3 },
  },
};
export const Page: Story = {
  name: 'Отдельная страница',
  args: { promotion: birthdayPromotion, standalone: true },
  play: async ({ canvas, userEvent, args }) => {
    await expect(
      canvas.getByRole('heading', { level: 1, name: birthdayPromotion.title })
    ).toBeVisible();
    await expect(
      canvas.getByRole('heading', { level: 2, name: 'Состав' })
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', {
        name: /^Добавить Ролл Жако в корзину за [\d\s]+ ₽$/,
      })
    );
    await expect(args.onQuantityChange).toHaveBeenCalledWith('42', 1);
  },
};
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
