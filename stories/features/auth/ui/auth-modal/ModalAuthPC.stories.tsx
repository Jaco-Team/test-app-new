import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { authScenarios } from '../../model/authDemo';
import { ModalAuthPC } from './ModalAuthPC';

// Сохраняем существующие ссылки на состояния. К каждому шагу ведут действия в текущей форме сайта.
const meta = {
  title: 'Фичи / Авторизация / Модальное окно',
  component: ModalAuthPC,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: { inline: false, height: '720px' },
      description: { component: 'Примеры состояний «Мой Жако». Только тестовые данные. Телефон 0000000000, пароль demo123, код 1234.' },
    },
  },
  argTypes: {
    scenario: { name: 'Сценарий', control: 'select', options: authScenarios },
    auth: { control: false },
  },
  args: { city: 'Тольятти', scenario: 'standard', onClose: fn(), onComplete: fn(), onSessionStarted: fn() },
} satisfies Meta<typeof ModalAuthPC>;

export default meta;
type Story = StoryObj<typeof meta>;
type Context = Parameters<NonNullable<Story['play']>>[0];

async function open({ canvasElement, userEvent }: Context, mode: 'login' | 'register' | 'sms' | 'reset') {
  const body = within(canvasElement.ownerDocument.body);
  await waitFor(() => expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible());
  if (mode === 'register') await userEvent.click(body.getByLabelText('Регистрация'));
  if (mode === 'sms' || mode === 'reset') {
    await userEvent.click(body.getByRole('button', { name: mode === 'sms' ? 'Войти без пароля' : 'Не помню пароль' }));
  }
  return body;
}

async function enterPhone(context: Context, mode: Parameters<typeof open>[1]) {
  const body = await open(context, mode);
  await context.userEvent.type(body.getByLabelText('Телефон'), '0000000000');
  if (mode === 'login') await context.userEvent.type(body.getByLabelText('Пароль'), 'demo123');
  return body;
}

async function openCode(context: Context, mode: 'sms' | 'reset' | 'register') {
  const { userEvent } = context;
  const body = await enterPhone(context, mode);
  if (mode === 'register') {
    await userEvent.click(body.getByRole('checkbox', { name: /Я даю согласие/ }));
    await userEvent.click(body.getByRole('checkbox', { name: /Я принимаю условия/ }));
  }
  await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
  const cells = await body.findAllByLabelText(/Цифра кода/);
  await userEvent.click(cells[0]);
  return body;
}

async function passwordForm(context: Context, mode: 'reset' | 'register', filled = true) {
  const body = await openCode(context, mode);
  await context.userEvent.keyboard('1234');
  const next = await body.findByLabelText('Новый пароль', { selector: 'input' });
  if (filled) {
    await context.userEvent.type(next, 'demo123');
    await context.userEvent.type(body.getByLabelText('Повторите пароль'), 'demo123');
  }
  return body;
}

export const Start: Story = { name: 'Вход' };
export const Start_Error: Story = {
  name: 'Вход с неверным паролем',
  play: async context => {
    const body = await enterPhone(context, 'login');
    await context.userEvent.type(body.getByLabelText('Пароль'), '4{Enter}');
    await expect(await body.findByRole('alertdialog')).toHaveTextContent('Неверный телефон или пароль');
  },
};
export const Start_Enter: Story = {
  name: 'Телефон и пароль введены',
  play: async context => { await enterPhone(context, 'login'); },
};
export const Start_Show_Password: Story = {
  name: 'Видимый пароль',
  play: async context => {
    const body = await enterPhone(context, 'login');
    await context.userEvent.click(body.getByRole('button', { name: 'Показать пароль' }));
  },
};
export const ResetPWD: Story = {
  name: 'Восстановление пароля',
  play: async context => { await open(context, 'reset'); },
};
export const ResetPWD_Error: Story = {
  name: 'Пароли не совпадают',
  play: async context => {
    const body = await passwordForm(context, 'reset');
    await context.userEvent.type(body.getByLabelText('Повторите пароль'), '4');
    await context.userEvent.click(body.getByRole('button', { name: 'Сохранить пароль' }));
    await expect(await body.findByRole('alertdialog')).toHaveTextContent('Пароли не совпадают');
  },
};
export const ResetPWD_Enter: Story = {
  name: 'Новый пароль введён',
  play: async context => { await passwordForm(context, 'reset'); },
};
export const ResetPWD_Show_Password: Story = {
  name: 'Новый пароль виден',
  play: async context => {
    const body = await passwordForm(context, 'reset');
    await context.userEvent.click(body.getAllByRole('button', { name: 'Показать пароль' })[0]);
  },
};
export const LoginSMS: Story = {
  name: 'Вход без пароля',
  play: async context => { await open(context, 'sms'); },
};
export const LoginSMS_Error: Story = {
  name: 'Ошибка отправки кода',
  args: { scenario: 'delivery-error' },
  play: async context => {
    const body = await enterPhone(context, 'sms');
    await context.userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(await body.findByRole('alertdialog')).toHaveTextContent('Не удалось получить код');
  },
};
export const LoginSMS_Enter: Story = {
  name: 'Вход без пароля с заполненным телефоном',
  play: async context => { await enterPhone(context, 'sms'); },
};
export const Create: Story = {
  name: 'Регистрация',
  play: async context => { await open(context, 'register'); },
};
export const Create_Enter: Story = {
  name: 'Регистрация с заполненным телефоном',
  play: async context => { await enterPhone(context, 'register'); },
};
export const Create_Show_Password: Story = {
  name: 'Видимый пароль при регистрации',
  play: async context => {
    const body = await passwordForm(context, 'register');
    await context.userEvent.click(body.getAllByRole('button', { name: 'Показать пароль' })[0]);
  },
};
export const Create_Done: Story = {
  name: 'Аккаунт создан',
  play: async context => {
    const body = await passwordForm(context, 'register');
    await context.userEvent.click(body.getByRole('button', { name: 'Сохранить пароль' }));
    await expect(await body.findByText('Аккаунт создан')).toBeVisible();
  },
};
export const LoginSMSCode: Story = {
  name: 'Проверочный код из СМС',
  args: { scenario: 'sms' },
  play: async context => { await openCode(context, 'sms'); },
};
export const LoginSMSCode_Error: Story = {
  name: 'Неверный проверочный код',
  args: { scenario: 'sms' },
  play: async context => {
    const body = await openCode(context, 'sms');
    await context.userEvent.keyboard('0000');
    await expect(await body.findByRole('alertdialog')).toHaveTextContent('Код неверный');
  },
};
export const LoginSMSCode_Done: Story = {
  name: 'Номер подтверждён',
  args: { scenario: 'sms' },
  play: async context => { await passwordForm(context, 'register', false); },
};
export const LoginSMSCode_End_Timer: Story = {
  name: 'Можно повторить отправку',
  args: { scenario: 'short-timer' },
  play: async context => {
    const body = await openCode(context, 'sms');
    await expect(await body.findByRole('button', { name: 'Отправить ещё раз' }, { timeout: 3000 })).toBeVisible();
  },
};
export const Finish: Story = {
  name: 'Пароль обновлён',
  play: async context => {
    const body = await passwordForm(context, 'reset');
    await context.userEvent.click(body.getByRole('button', { name: 'Сохранить пароль' }));
    await expect(await body.findByText('Пароль обновлён')).toBeVisible();
  },
};

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
