import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { banners, comboBanner } from '../banner-list/banners';
import { PromoModal } from './PromoModal';

function Preview({ isOpen, onClose, ...props }: ComponentProps<typeof PromoModal>) {
  const [closed, setClosed] = useState(false);
  return (
    <>
      {closed && <button type="button" onClick={() => setClosed(false)}>Показать условия акции</button>}
      <PromoModal {...props} isOpen={isOpen && !closed} onClose={() => { setClosed(true); onClose(); }} />
    </>
  );
}

const meta = {
  title: 'Виджеты / Акции / Модалка баннера',
  component: PromoModal,
  args: { isOpen: true, banner: banners[0], onClose: fn() },
  render: (args) => <Preview {...args} />,
} satisfies Meta<typeof PromoModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Новогодний сет' };
export const Closed: Story = { name: 'Закрыто', args: { isOpen: false } };
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet, args: { banner: banners[3] } };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Combo: Story = {
  name: 'Комбо с промокодом',
  args: { banner: comboBanner, onApplyPromo: fn(() => true) },
};
const activateCombo = fn(async () => true);
export const ApplyCombo: Story = {
  name: 'Применить промокод',
  args: { banner: comboBanner, onApplyPromo: activateCombo },
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog', { name: comboBanner.title }));
    await expect(dialog.getByText('2053 ₽')).toBeInTheDocument();
    await expect(dialog.queryByRole('button', { name: /в корзину/ })).toBeNull();
    const request = Promise.withResolvers<boolean>();
    activateCombo.mockReturnValueOnce(request.promise);
    const apply = dialog.getByRole('button', { name: 'Воспользоваться акцией' });
    await userEvent.click(apply);
    await expect(apply).toBeDisabled();
    await expect(args.onApplyPromo).toHaveBeenCalledWith('МАМБО');
    request.resolve(true);
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
  },
};
export const PromoUnavailable: Story = {
  name: 'Промокод недоступен',
  args: { banner: comboBanner, onApplyPromo: fn(() => false) },
  play: async ({ canvasElement, userEvent }) => {
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Воспользоваться акцией' }));
    await expect(await dialog.findByRole('alert')).toHaveTextContent('Не удалось применить промокод «МАМБО»');
    await expect(dialog.getByRole('button', { name: 'Воспользоваться акцией' })).toBeEnabled();
  },
};
