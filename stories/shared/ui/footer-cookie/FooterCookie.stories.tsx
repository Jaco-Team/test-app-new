import type { Meta, StoryObj } from '@storybook/react';

import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import { FooterCookie } from './FooterCookie';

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
