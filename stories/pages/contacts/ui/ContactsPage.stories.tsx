import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { ContactsPage } from './ContactsPage';

const meta = {
  title: 'Страницы/Контакты',
  component: ContactsPage,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти' },
  argTypes: { city: { name: 'Город', control: 'select', options: ['Тольятти', 'Самара'] } },
  render: (args) => <ContactsPage key={args.city} {...args} />,
} satisfies Meta<typeof ContactsPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Выбор города и зон доставки',
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const toggle = canvas.getByRole('checkbox', { name: 'Показать зону доставки' });
    await userEvent.click(toggle);
    await expect(toggle).not.toBeChecked();
    const trigger = canvas.getByRole('button', { name: 'Тольятти' });
    await userEvent.click(trigger);
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'Тольятти', checked: true }));
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(toggle).not.toBeChecked();
    await userEvent.click(trigger);
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'Самара', checked: false }));
    await expect(await canvas.findByRole('heading', { name: 'Контакты в Самаре' })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Самара' })).toHaveFocus());
    await expect(canvas.getByText('8 (846) 300-46-53')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Кафе на карте, Молодёжная 2' })).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Кафе на карте, Ленинградская 47' })).toBeNull();
    await expect(toggle).toBeChecked();
  },
};
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };

const cityMenu: Story = {
  args: { city: 'Самара' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const trigger = within(canvasElement).getByRole('button', { name: 'Самара' });
    await userEvent.click(trigger);
    const menu = await body.findByRole('menu', { name: 'Выберите город' });
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(within(menu).getByRole('menuitemradio', { checked: true })).toHaveTextContent('Самара');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    const option = await body.findByRole('menuitemradio', { name: 'Тольятти' });
    const text = canvasElement.ownerDocument.createRange();
    text.selectNodeContents(within(option).getByText('Тольятти'));
    await waitFor(() => {
      expect(option).toBeVisible();
      const box = option.getBoundingClientRect();
      const label = text.getBoundingClientRect();
      expect(label.left).toBeGreaterThan(box.left);
      if (trigger.getAttribute('aria-haspopup') === 'dialog') {
        expect(body.getByRole('dialog', { name: 'Выберите город' })).toBeVisible();
      } else {
        const field = trigger.getBoundingClientRect();
        expect(box.top).toBeGreaterThanOrEqual(field.bottom);
        expect(Math.abs(box.left - field.left)).toBeLessThan(1);
        expect(Math.abs(box.width - field.width)).toBeLessThan(1);
        expect(Math.abs((label.left - box.left) - (box.right - label.right))).toBeLessThan(1);
      }
    });
  },
};

export const CityMenuMobile: Story = {
  ...cityMenu, name: 'Выбор города · телефон', globals: responsiveStoryGlobals.Mobile,
};
export const CityMenuTablet: Story = {
  ...cityMenu, name: 'Выбор города · планшет', globals: responsiveStoryGlobals.Tablet,
};
export const CityMenuDesktop: Story = {
  ...cityMenu, name: 'Выбор города · компьютер', globals: responsiveStoryGlobals.Desktop,
};

export const SelectCafe: Story = {
  name: 'Выбор кафе',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.queryByRole('textbox', { name: 'Поиск адреса' });
    if (input) {
      await userEvent.click(canvas.getByRole('button', { name: 'Матросова 32' }));
    } else {
      await userEvent.click(canvas.getByRole('button', { name: 'Ленинградская 47' }));
      const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Выберите кафе' });
      await userEvent.click(within(dialog).getByRole('button', { name: /Матросова 32/ }));
    }
    await expect(await canvas.findByRole('button', { name: 'Кафе на карте, Матросова 32' })).toHaveAttribute('aria-pressed', 'true');
  },
};
