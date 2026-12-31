import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import { Field } from './Field';

const meta = {
  title: 'Общие элементы / Поля ввода',
  component: Field,
  parameters: { layout: 'centered' },
  args: { field: 'name', initialValue: '', readOnly: false, disabled: false },
  argTypes: {
    field: {
      name: 'Поле',
      options: ['name', 'phone', 'comment'],
      control: { type: 'select', labels: { name: 'Имя', phone: 'Телефон', comment: 'Сообщение курьеру' } },
    },
    initialValue: { name: 'Начальное значение' },
    readOnly: { name: 'Только чтение' },
    disabled: { name: 'Недоступно' },
  },
  render: args => <Field key={args.field + args.initialValue} {...args} />,
} satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Имя' };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };
export const Filled: Story = { name: 'Заполненное поле', args: { initialValue: 'Анна' } };
export const ReadOnly: Story = {
  name: 'Номер доступен только для чтения',
  args: { field: 'phone', initialValue: '8 (000) 000-00-00', readOnly: true },
};
export const Disabled: Story = {
  name: 'Недоступное поле',
  args: { initialValue: 'Анна', disabled: true },
};
export const Phone: Story = {
  name: 'Маска номера телефона',
  args: { field: 'phone' },
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, userEvent }) => {
    const phone = canvas.getByLabelText('Телефон');
    await userEvent.type(phone, '0000000000');
    await expect(phone).toHaveValue('8 (000) 000-00-00');
  },
};
export const Comment: Story = {
  name: 'Сообщение курьеру',
  args: { field: 'comment' },
  play: async ({ canvas, userEvent }) => {
    const comment = canvas.getByRole('textbox', { name: 'Сообщение курьеру' });
    await userEvent.type(comment, 'Вход со двора{Enter}Позвоните у подъезда');
    await expect(comment).toHaveValue('Вход со двора\nПозвоните у подъезда');
  },
};
