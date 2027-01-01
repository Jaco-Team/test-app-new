import { useState } from 'react';
import { Button } from '@mui/material';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, within } from 'storybook/test';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { ReceiptEmail } from './ReceiptEmail';

const meta = {
  title: 'Фичи / Оформление заказа / Почта для чека',
  component: ReceiptEmail,
  args: { mobile: false, email: '', onSave: fn(), onClose: fn() },
  argTypes: { mobile: { control: false } },
  render: function Example(args) {
    const mobile = useHomeMobileLayout();
    const [open, setOpen] = useState(true);
    const [saved, setSaved] = useState<string>();
    return open ? (
      <ReceiptEmail
        key={args.email}
        mobile={mobile}
        email={saved ?? args.email}
        onClose={() => {
          args.onClose();
          setOpen(false);
        }}
        onSave={(email) => {
          args.onSave(email);
          setSaved(email);
          setOpen(false);
        }}
      />
    ) : (
      <Button onClick={() => setOpen(true)}>Почта для чека</Button>
    );
  },
} satisfies Meta<typeof ReceiptEmail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Keyboard: Story = {
  name: 'Исправление почты с клавиатуры',
  globals: responsiveStoryGlobals.Desktop,
  args: { email: '  receipt@  ' },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const input = await body.findByRole('textbox', {
      name: 'Электронная почта',
    });
    await expect(input).toHaveValue('receipt@');
    await expect(input).toHaveAccessibleDescription(
      'Сохранённое значение не похоже на email'
    );
    await userEvent.click(input);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(body.getByRole('alert')).toHaveTextContent(
      'Введите корректный email, например name@example.ru'
    );
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{End}example.org');
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(args.onSave).toHaveBeenCalledWith('receipt@example.org');
    await userEvent.click(
      await body.findByRole('button', { name: 'Почта для чека' })
    );
    await expect(await body.findByRole('textbox')).toHaveValue(
      'receipt@example.org'
    );
    await expect(body.queryByRole('alert')).toBeNull();
  },
};
