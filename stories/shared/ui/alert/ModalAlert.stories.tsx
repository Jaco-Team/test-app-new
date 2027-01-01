import { useState, type ComponentProps } from 'react';
import { Button } from '@mui/material';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';

function Example({ onClose, ...props }: ComponentProps<typeof ModalAlert>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Показать уведомление</Button>
      {open && (
        <ModalAlert
          {...props}
          onClose={() => {
            setOpen(false);
            onClose();
          }}
        />
      )}
    </>
  );
}

const meta = {
  title: 'Общие элементы / Уведомления',
  component: ModalAlert,
  parameters: { layout: 'fullscreen' },
  args: { message: 'Промокод активирован', success: true, onClose: fn() },
  argTypes: {
    message: { name: 'Текст уведомления' },
    success: { name: 'Успешное действие' },
  },
  render: (args) => <Example {...args} />,
} satisfies Meta<typeof ModalAlert>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = { name: 'Промокод активирован' };
export const Error: Story = {
  name: 'Не выбран адрес',
  args: { success: false, message: 'Необходимо выбрать адрес доставки' },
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

export const Close: Story = {
  name: 'Закрытие и повторный показ',
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const alert = within(await body.findByRole('alertdialog'));
    await waitFor(() => expect(alert.getByText(args.message)).toBeVisible());
    await expect(
      alert.getByRole('progressbar', { name: 'До закрытия уведомления' })
    ).toBeVisible();
    await userEvent.click(
      alert.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull());
    await expect(args.onClose).toHaveBeenCalledOnce();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Показать уведомление' })
    );
    await waitFor(() => expect(body.getByRole('alertdialog')).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull());
    await expect(args.onClose).toHaveBeenCalledTimes(2);
  },
};
