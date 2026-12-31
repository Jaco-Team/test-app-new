import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { authScenarios } from '@stories/features/auth/model/authDemo';
import { confirmInput } from '@stories/shared/lib/storybook/confirmInput';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Storefront } from './Storefront';

const meta = {
  title: 'Витрина / Вход и оформление',
  component: Storefront,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: 'Тестовый телефон 0000000000, пароль demo123, код 1234. Истории начинаются без входа. Заказы, звонки и СМС не отправляются.' } },
  },
  argTypes: { authScenario: { control: 'select', options: authScenarios, name: 'Сценарий входа' } },
  args: { path: '/togliatti/menu/pizza', initialCounts: { '135': 1 }, authenticated: false },
  render: args => <Storefront {...args} key={[args.path, args.authenticated, args.yandexReturn].join(':')} />,
} satisfies Meta<typeof Storefront>;

export default meta;
type Story = StoryObj<typeof meta>;
type Context = Parameters<NonNullable<Story['play']>>[0];

export const Guest: Story = { name: 'Гость с товаром в корзине' };
export const MobileCart: Story = {
  name: 'Оформление гостем на телефоне',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/cart' },
};
export const SignedIn: Story = {
  name: 'Покупатель с сохранёнными адресами',
  args: { authenticated: true },
};

async function openCheckout({ canvasElement, userEvent }: Context) {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(await body.findByRole('button', { name: /Корзина, количество 1, сумма 659/ }));
  await userEvent.click(await body.findByRole('button', { name: 'Оформить заказ' }));
  return within(await body.findByRole('dialog', { name: 'Оформить заказ' }));
}

async function login({ canvasElement, userEvent }: Context) {
  const body = within(canvasElement.ownerDocument.body);
  const dialog = within(await body.findByRole('dialog', { name: 'Мой Жако' }));
  await userEvent.type(dialog.getByLabelText('Телефон'), '0000000000');
  await userEvent.type(dialog.getByLabelText('Пароль'), 'demo123{Enter}');
  await waitFor(() => expect(body.queryByRole('dialog', { name: 'Мой Жако' })).toBeNull());
}

export const Delivery: Story = {
  name: 'Вход из доставки и выбор адреса',
  globals: responsiveStoryGlobals.Desktop,
  play: async context => {
    const { userEvent, canvas, canvasElement } = context;
    const body = within(canvasElement.ownerDocument.body);
    const checkout = await openCheckout(context);
    await userEvent.click(checkout.getByRole('button', { name: 'Выберите адрес' }));
    await login(context);
    await expect(body.queryByRole('dialog')).toBeNull();
    await expect(await canvas.findByRole('button', { name: 'История заказов' })).toHaveTextContent('А');
    const order = await openCheckout(context);
    await userEvent.click(order.getByRole('button', { name: 'Выберите адрес' }));
    await userEvent.click(await body.findByText('Работа'));
    await expect(await body.findByRole('button', { name: /Работа/ })).toBeVisible();
    await userEvent.click(await body.findByRole('button', { name: /Способ оплаты|СБП на сайте/ }));
    await userEvent.click(await body.findByText('Картой на сайте'));
    await userEvent.click(await body.findByRole('button', { name: 'Проверить заказ' }));
    const review = within(await body.findByRole('dialog', { name: 'Состав заказа' }));
    await waitFor(() => expect(review.getByText('г. Тольятти, ул. Революционная, 52')).toBeVisible());
    await expect(review.getByText('Пепперони')).toBeVisible();
    await expect(review.getByRole('button', { name: 'Подтвердить заказ' })).toBeEnabled();
  },
};

export const Pickup: Story = {
  name: 'Вход из самовывоза и выход на планшете',
  globals: responsiveStoryGlobals.Tablet,
  play: async context => {
    const { userEvent, canvas } = context;
    const checkout = await openCheckout(context);
    await userEvent.click(checkout.getByLabelText('Самовывоз'));
    await userEvent.click(checkout.getByRole('button', { name: 'Выберите кафе' }));
    await login(context);
    const order = await openCheckout(context);
    await expect(order.getByRole('button', { name: 'Выберите кафе' })).toBeInTheDocument();
    await userEvent.click(order.getByRole('button', { name: 'Закрыть' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'История заказов' }));
    await expect(await canvas.findByRole('heading', { name: 'История заказов' })).toBeVisible();
    await userEvent.click(canvas.getByRole('link', { name: 'Личные данные' }));
    await expect(await canvas.findByLabelText('Телефон')).toHaveValue('8 (000) 000-00-00');
    await userEvent.click(canvas.getByRole('link', { name: 'Выйти' }));
    await expect(await canvas.findByRole('button', { name: 'Войти в аккаунт' })).toBeVisible();
    const guest = await openCheckout(context);
    await userEvent.click(guest.getByRole('button', { name: 'Проверить заказ' }));
    await expect(await within(context.canvasElement.ownerDocument.body).findByLabelText('Телефон')).toHaveValue('');
  },
};

export const Code: Story = {
  name: 'Вход по коду без ухода из корзины',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/cart' },
  play: async ({ canvasElement, userEvent, canvas }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button', { name: 'Способ оплаты' }));
    await userEvent.click(await body.findByRole('button', { name: 'Войти без пароля' }));
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    const cells = await body.findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.keyboard('1234');
    await userEvent.click(await canvas.findByRole('button', { name: 'Выберите адрес' }));
    await userEvent.click(await body.findByText('Работа'));
    await expect(await canvas.findByRole('button', { name: /Работа/ })).toBeVisible();
    await expect(canvas.getByText('Пепперони')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Открыть меню' }));
    await userEvent.click(await body.findByRole('button', { name: 'Аккаунт' }));
    await expect(await canvas.findByText('8 (000) 000-00-00')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Выйти' }));
    const exit = within(await body.findByRole('dialog', { name: 'Выйти из профиля' }));
    await userEvent.click(exit.getByRole('button', { name: 'Выйти' }));
    await expect(await canvas.findByRole('article', { name: 'Новогодний сет' })).toBeInTheDocument();
  },
};

export const Registration: Story = {
  name: 'Регистрация при оформлении первого заказа',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/cart' },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: 'Проверить заказ' }));
    await userEvent.click(await body.findByLabelText('Регистрация'));
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    await userEvent.click(body.getByRole('checkbox', { name: /Я даю согласие/ }));
    await userEvent.click(body.getByRole('checkbox', { name: /Я принимаю условия/ }));
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    const cells = await body.findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.keyboard('1234');
    await userEvent.type(await body.findByLabelText('Новый пароль'), 'demo234');
    await userEvent.type(body.getByLabelText('Повторите пароль'), 'demo234');
    await userEvent.click(body.getByRole('button', { name: 'Сохранить пароль' }));
    await userEvent.click(await body.findByRole('button', { name: 'Продолжить' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'Выберите адрес' }));
    await expect(body.queryByText('Работа')).toBeNull();
    await userEvent.click(await body.findByRole('button', { name: 'Добавить новый' }));
    const form = within(await body.findByRole('dialog', { name: /Новый адрес/ }));
    await userEvent.click(form.getByRole('button', { name: 'Улица и номер дома' }));
    const streetInput = await body.findByRole('combobox', { name: 'Улица и номер дома' });
    await userEvent.type(streetInput, 'ул. Мира, 61');
    await confirmInput(streetInput);
    await userEvent.click(form.getByRole('button', { name: 'Сохранить' }));
    await expect(await canvas.findByRole('button', { name: /Мира, 61/ })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Способ оплаты' }));
    await userEvent.click(await body.findByText('Картой на сайте'));
    await userEvent.click(await canvas.findByRole('button', { name: 'Проверить заказ' }));
    const mail = within(await body.findByRole('dialog', { name: 'Введите электронную почту' }));
    await userEvent.type(mail.getByLabelText('Электронная почта'), 'demo@example.com');
    await userEvent.click(mail.getByRole('button', { name: 'Сохранить' }));
    const review = within(await body.findByRole('dialog', { name: 'Состав заказа' }));
    await waitFor(() => expect(review.getByText('Пепперони')).toBeVisible());
    await userEvent.click(review.getByRole('button', { name: 'Изменить заказ' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'Открыть меню' }));
    await userEvent.click(await body.findByRole('button', { name: 'Аккаунт' }));
    await userEvent.click(await canvas.findByRole('link', { name: 'Личные данные' }));
    await expect(await canvas.findByLabelText('Электронная почта')).toHaveValue('demo@example.com');
  },
};

export const YandexSuccess: Story = {
  name: 'Успешный возврат из Яндекс ID',
  globals: responsiveStoryGlobals.Tablet,
  args: { path: '/togliatti?code=demo', yandexReturn: 'success' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('button', { name: 'История заказов' })).toBeVisible();
  },
};

export const YandexError: Story = {
  name: 'Ошибка при возврате из Яндекс ID',
  globals: responsiveStoryGlobals.Desktop,
  args: { path: '/togliatti?code=demo', yandexReturn: 'error' },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByRole('alertdialog')).toHaveTextContent('Не удалось войти через Яндекс ID');
    await userEvent.click(body.getByRole('button', { name: 'Закрыть уведомление' }));
    await expect(await canvas.findByRole('button', { name: 'Войти в аккаунт' })).toBeVisible();
  },
};

export const PrivateLink: Story = {
  name: 'Закрытый раздел без входа',
  globals: responsiveStoryGlobals.Desktop,
  args: { path: '/samara/profile' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: 'Доставка роллов и пиццы в Самаре' })).toBeVisible();
    await expect(canvas.queryByLabelText('Телефон')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Войти в аккаунт' })).toBeVisible();
  },
};

export const PaymentReturn: Story = {
  name: 'Вход после возврата с оплаты',
  globals: responsiveStoryGlobals.Desktop,
  args: { path: '/togliatti/zakazy?sbp_return=1' },
  play: async context => {
    const { canvas, userEvent } = context;
    await expect(await canvas.findByText('Войдите в аккаунт, чтобы проверить оплату заказа.')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Открыть заказ/ })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Войти в аккаунт' }));
    await login(context);
    await expect(await canvas.findByRole('heading', { name: 'История заказов' })).toBeVisible();
    await expect(canvas.getByText(/Вы вернулись с оплаты/)).toBeVisible();
  },
};
