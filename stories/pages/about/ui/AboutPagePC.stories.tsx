import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { navigate } from '@storybook/addon-links';
import { expect, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { AboutPagePC } from './AboutPagePC';

const meta = {
  title: 'Страницы / О компании',
  component: AboutPagePC,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {
    city: 'Тольятти',
    page: { page_h: 'О нас' },
    onBack: () =>
      navigate({ storyId: 'страницы-документы-все-документы--mobile' }),
  },
} satisfies Meta<typeof AboutPagePC>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 1, name: 'О нас' })
    ).toBeVisible();
    await expect(canvas.getAllByRole('heading', { level: 2 })).toHaveLength(8);
    for (const name of [
      'информационной системы «Жако Шеф»',
      'Подробнее тут.',
    ]) {
      const link = canvas.getByRole('link', { name });
      await expect(getComputedStyle(link).textDecorationLine).toContain(
        'underline'
      );
    }
    await expect(
      canvas.getByRole('img', { name: 'О кафе Жако' }).getAttribute('src')
    ).toContain('new_main_min.png');
  },
};
export const ArrowUp: Story = {
  name: 'Ссылка наверх',
  args: { showScrollTop: true },
};
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const EmptyTitle: Story = {
  name: 'Без заголовка с сервера',
  args: { page: { page_h: ' ' } },
  play: async ({ canvasElement, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('heading', { level: 1, name: 'О нас' })
    ).toBeVisible();
    const nav = canvas.queryByRole('navigation', { name: 'Оглавление' });
    if (!nav) {
      await expect(
        canvas.getByRole('link', { name: 'Назад к документам' })
      ).toHaveAttribute('href', '/togliatti/document');
      return;
    }
    const links = within(nav).getAllByRole('link');
    await expect(links).toHaveLength(8);
    for (const link of links) {
      const id = link.getAttribute('href')!.slice(1);
      const section = canvasElement.ownerDocument.getElementById(id);
      await expect(section?.querySelector('h2')).toHaveTextContent(
        link.textContent!
      );
    }
    await userEvent.click(links[0]);
    await expect(
      canvas
        .getByRole('heading', { name: 'Превосходные блюда' })
        .closest('section')
    ).toHaveFocus();
  },
};
