import { useMediaQuery } from '@mui/material';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, within } from 'storybook/test';
import { sampleProduct } from '@stories/entities/product/model/fixtures';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { CheckoutConfirm, CheckoutReview } from './CheckoutConfirm';

const fields = {
  pickup: false,
  address: 'ул. Мира, 10, кв. 8',
  cafe: 'ул. Мира, 10',
  time: 'Сегодня с 18:30 до 19:00',
  payment: 'Наличными',
  change: '2500',
  comment: 'Позвонить по прибытии',
};

const meta = {
  title: 'Фичи / Оформление заказа / Состав заказа',
  component: CheckoutConfirm,
  args: {
    city: 'Тольятти',
    mobile: false,
    fields,
    onBack: fn(),
    lines: [
      { product: sampleProduct('135'), quantity: 1, subtotal: 659 },
      { product: sampleProduct('172'), quantity: 1, subtotal: 1499 },
    ],
    discount: 105,
    total: 2053,
  },
  argTypes: { mobile: { control: false } },
  render: function Review(args) {
    const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
      noSsr: true,
    });
    return <CheckoutReview {...args} mobile={mobile} />;
  },
} satisfies Meta<typeof CheckoutConfirm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = {
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, args, userEvent }) => {
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog')
    );
    await expect(dialog.getByLabelText('Сумма заказа')).toHaveTextContent(
      '2 053 ₽'
    );
    await expect(dialog.getByText('Сдача с 2 500 ₽')).toBeInTheDocument();
    await expect(
      dialog.getByRole('button', { name: 'Подтвердить заказ' })
    ).toBeEnabled();
    await userEvent.click(
      dialog.getByRole('button', { name: 'Изменить заказ' })
    );
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};
export const Pickup: Story = {
  name: 'Самовывоз с оплатой картой',
  args: { fields: { ...fields, pickup: true, payment: 'Картой', comment: '' } },
  play: async ({ canvasElement }) => {
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog')
    );
    await expect(
      dialog.getByText('Тольятти, ул. Мира, 10')
    ).toBeInTheDocument();
    await expect(dialog.queryByText('Доставка')).toBeNull();
    await expect(dialog.queryByText(/Сдача с/)).toBeNull();
  },
};
