import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import { CityField, cities } from './CityField';

const meta = {
  title: 'Общие элементы / Выбор города в адресе',
  component: CityField,
  parameters: { layout: 'centered' },
  args: { initialCity: 'togliatti', disabled: false },
  argTypes: {
    initialCity: {
      name: 'Город',
      options: cities.map(item => item.id),
      control: { type: 'select', labels: Object.fromEntries(cities.map(item => [item.id, item.name])) },
    },
    disabled: { name: 'Недоступно' },
  },
  render: args => <CityField key={args.initialCity} {...args} />,
} satisfies Meta<typeof CityField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Город доставки' };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };
export const Disabled: Story = {
  name: 'Выбор недоступен',
  args: { initialCity: 'samara', disabled: true },
};
export const ChangeCity: Story = {
  name: 'Смена города и закрытие списка',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const field = canvas.getByRole('combobox', { name: 'Город' });
    const body = within(canvasElement.ownerDocument.body);
    await expect(field).toHaveTextContent('Тольятти');
    await userEvent.click(field);
    await userEvent.click(await body.findByRole('option', { name: 'Самара' }));
    await expect(field).toHaveTextContent('Самара');
    await waitFor(() => expect(body.queryByRole('listbox')).toBeNull());
    await userEvent.click(field);
    await expect(await body.findByRole('option', { name: 'Самара' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('listbox')).toBeNull());
    await expect(field).toHaveTextContent('Самара');
  },
};
