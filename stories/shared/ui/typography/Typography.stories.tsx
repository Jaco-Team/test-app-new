import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Typography } from './Typography';
import { SiteText, siteTextVariants } from './SiteText';

const meta = {
  title: 'Дизайн-система / Типографика',
  component: SiteText,
  parameters: { layout: 'fullscreen', controls: { disable: true } },
  tags: ['!autodocs'],
  render: () => <Typography />,
  args: { as: 'p', variant: 'font44_500', children: 'Филадельфия с лососем' },
} satisfies Meta<typeof SiteText>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Все стили' };

const checkSamples: Story['play'] = async ({ canvas, canvasElement }) => {
  await expect(canvasElement.querySelectorAll('.ds-type__row:not([hidden])')).toHaveLength(siteTextVariants.length);
  await expect(canvasElement.querySelector('[data-specimen="font22_400_"]')).toHaveStyle({ fontWeight: '400' });
  await expect(getComputedStyle(canvas.getByText('Новинка')).fontFamily).toContain('Roboto Condensed');
  await expect(getComputedStyle(canvasElement.querySelector('[data-specimen="previous"]')!).textDecorationLine).toBe('line-through');
  await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth + 1);
};

export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile, play: checkSamples };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet, play: checkSamples };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop, play: checkSamples };

export const Playground: Story = {
  name: 'Пример текста',
  parameters: { layout: 'padded', controls: { disable: false, include: ['children', 'variant', 'as'] } },
  argTypes: {
    children: { name: 'Текст', control: 'text' },
    variant: { name: 'Стиль', options: siteTextVariants, control: 'select' },
    as: { name: 'Тег', options: ['span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'small', 's', 'em'], control: 'select' },
  },
  render: (args) => <SiteText {...args} />,
};

export const Interaction: Story = {
  name: 'Проверка образцов и поиска',
  play: async ({ canvas, canvasElement, userEvent }) => {
    const sample = canvas.getByRole('textbox', { name: 'Текст образца' });
    const search = canvas.getByRole('searchbox', { name: 'Поиск стилей' });
    await userEvent.clear(sample);
    await userEvent.type(sample, 'Сет № 1');
    await expect(canvasElement.querySelector('[data-specimen="lead"]')).toHaveTextContent('Сет № 1');
    await userEvent.type(search, 'font60_600');
    await expect(canvas.getByText('font60_600')).toBeVisible();
    await expect(canvas.getByText('fontH1')).not.toBeVisible();
    await expect(canvasElement.querySelector('[data-specimen="font60_600"]')).toHaveStyle({ fontWeight: '600' });
    await userEvent.clear(search);
    await userEvent.click(canvas.getByRole('button', { name: 'Сбросить' }));
    await expect(sample).toHaveValue('Роллы и пицца');
    canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
  },
};
