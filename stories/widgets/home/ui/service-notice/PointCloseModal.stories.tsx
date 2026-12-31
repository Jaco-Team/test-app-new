import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { NoticePreview } from './NoticePreview';
import { PointCloseModal } from './PointCloseModal';

const meta = {
  title: 'Виджеты / Главная / Перебои в работе кафе и доставки',
  component: PointCloseModal,
  args: { open: true, onClose: fn() },
  render: (args) => <NoticePreview component={PointCloseModal} {...args} />,
} satisfies Meta<typeof PointCloseModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Close: Story = {
  name: 'Закрытие клавишей Escape',
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: /Возможны сбои/ });
    await expect(dialog).toHaveTextContent('ограничений мобильного интернета');
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledOnce();
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
  },
};
