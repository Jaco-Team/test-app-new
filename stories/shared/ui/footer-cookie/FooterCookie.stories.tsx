import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn } from 'storybook/test';

import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import { FooterCookie } from '@/storefront/shared/ui/footer-cookie/FooterCookie';

const meta = {
  title: 'Общие элементы / Уведомление о cookie',
  component: FooterCookie,
  tags: ['autodocs'],
} satisfies Meta<typeof FooterCookie>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    cityName: 'samara',
  },
};

export const Mobile: Story = {
  args: Default.args,
  globals: responsiveStoryGlobals.Mobile,
};

export const Tablet: Story = {
  args: Default.args,
  globals: responsiveStoryGlobals.Tablet,
};

export const Desktop: Story = {
  args: Default.args,
  globals: responsiveStoryGlobals.Desktop,
};

export const Accept: Story = {
  name: 'Согласие на использование cookie',
  args: { ...Default.args, onAccept: fn() },
  play: async ({ canvas, args, userEvent }) => {
    await expect(
      canvas.getByRole('link', { name: 'используем' })
    ).toHaveAttribute('href', '/samara/politika-legal');
    await userEvent.click(canvas.getByRole('button', { name: 'Согласен' }));
    await expect(args.onAccept).toHaveBeenCalledOnce();
    await expect(
      canvas.queryByRole('button', { name: 'Согласен' })
    ).not.toBeInTheDocument();
  },
};
