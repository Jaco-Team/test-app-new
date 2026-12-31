import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { NoticePreview } from './NoticePreview';
import { SamaraEntranceWorksModal } from './SamaraEntranceWorksModal';

const meta = {
  title: 'Виджеты / Главная / Работы в Самаре',
  component: SamaraEntranceWorksModal,
  args: { open: true, onClose: fn() },
  render: (args) => (
    <NoticePreview component={SamaraEntranceWorksModal} {...args} />
  ),
} satisfies Meta<typeof SamaraEntranceWorksModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Close: Story = {
  name: 'Фото входа и закрытие уведомления',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', {
      name: 'Важная информация',
    });
    await expect(dialog).toHaveTextContent('На Куйбышева ремонтируют вход');
    await expect(
      within(dialog).getByRole('img', { name: /Входная группа на Куйбышева/ })
    ).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Закрыть' })
    );
    await expect(args.onClose).toHaveBeenCalledOnce();
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
  },
};
