import { expect } from 'storybook/test';
import { textContrast } from '@stories/shared/lib/storybook/textContrast';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Badge } from './Badge';

const meta = {
  title: 'Сущности / Товар / Тег',
  component: Badge,
  tags: ['autodocs'],
  play: async ({ canvas }) => {
    const label = canvas.getByText(/новинка|хит|скидка|обновлено|остро/i);
    await expect(textContrast(label)).toBeGreaterThanOrEqual(4.5);
  },
  args: { type: 'hit', size: 'big' },
  argTypes: {
    size: { control: 'radio', options: ['big', 'small'] },
    type: {
      control: 'radio',
      options: ['hit', 'new', 'sale', 'updated', 'hot'],
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Hit: Story = { name: 'Хит' };
export const New: Story = { name: 'Новинка', args: { type: 'new' } };
export const Sale: Story = { name: 'Скидка', args: { type: 'sale' } };
export const Updated: Story = { name: 'Обновлено', args: { type: 'updated' } };
export const Hot: Story = { name: 'Остро', args: { type: 'hot' } };
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
