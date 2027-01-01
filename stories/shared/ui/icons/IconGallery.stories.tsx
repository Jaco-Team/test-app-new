import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { IconGallery } from './IconGallery';

const meta = {
  title: 'Дизайн-система / Иконки',
  component: IconGallery,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof IconGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Все иконки' };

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

export const Interaction: Story = {
  name: 'Проверка фильтров',
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox', { name: 'Поиск иконок' });
    await expect(canvas.queryByText('LoupeMobile')).toBeNull();
    await userEvent.type(search, 'корзина');
    await expect(canvas.getByText('BasketIconNew')).toBeVisible();
    await expect(canvas.getByText('BasketIconNew')).toHaveAttribute(
      'title',
      "import { BasketIconNew } from '@/storefront/shared/ui/icons/header';"
    );
    await userEvent.clear(search);
    await userEvent.type(search, 'loupemobile');
    await expect(canvas.getByText('Иконки не найдены')).toBeVisible();
    await userEvent.selectOptions(
      canvas.getByRole('combobox', { name: 'Использование' }),
      'unused'
    );
    await expect(
      canvas.getByRole('button', { name: 'Скопировать импорт LoupeMobile' })
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Сбросить фильтры' })
    );
    await expect(search).toHaveValue('');
    await expect(canvas.getByText('SvgLogo')).toBeVisible();
  },
};
