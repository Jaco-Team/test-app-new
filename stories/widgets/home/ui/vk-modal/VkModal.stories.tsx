import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { VkModal } from './VkModal';

function Preview({ open, onClose, ...props }: ComponentProps<typeof VkModal>) {
  const [closed, setClosed] = useState(false);
  return (
    <>
      {closed && <button type="button" onClick={() => setClosed(false)}>Показать приглашение</button>}
      <VkModal {...props} open={open && !closed} onClose={() => { setClosed(true); onClose(); }} />
    </>
  );
}

const meta = {
  title: 'Виджеты / Главная / Приглашение ВКонтакте',
  component: VkModal,
  args: { open: true, city: 'Тольятти', onClose: fn() },
  render: (args) => <Preview {...args} />,
} satisfies Meta<typeof VkModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Samara: Story = {
  name: 'Группа Самары и закрытие окна',
  args: { city: 'Самара' },
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog', { name: 'Жако ВКонтакте' }));
    for (const link of dialog.getAllByRole('link')) {
      await expect(link).toHaveAttribute('href', 'https://vk.com/jacofood_smr');
      await expect(link).toHaveAttribute('rel', 'noreferrer');
    }
    await userEvent.click(dialog.getByRole('button', { name: 'Закрыть' }));
    await expect(args.onClose).toHaveBeenCalledOnce();
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
  },
};
