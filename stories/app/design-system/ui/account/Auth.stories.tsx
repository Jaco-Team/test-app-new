import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import type { AuthScenario } from '@stories/features/auth/model/authDemo';
import type { AuthPreview } from '@stories/features/auth/model/useAuthForm';
import { AuthDialog } from '@stories/features/auth/ui/auth-modal/AuthDialog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Storefront } from '@stories/app/storefront/ui/Storefront';
import { CaseGallery } from '../CaseGallery';

type AuthCase = { group: string; label: string; preview: AuthPreview; scenario?: AuthScenario };
const cases: AuthCase[] = [
  { group: 'Вход и регистрация', label: 'Без данных', preview: 'start' },
  { group: 'Вход и регистрация', label: 'Телефон и пароль', preview: 'filled' },
  { group: 'Вход и регистрация', label: 'Регистрация и согласия', preview: 'register' },
  { group: 'Вход и регистрация', label: 'Восстановление', preview: 'recovery' },
  { group: 'Вход и регистрация', label: 'Ошибка входа', preview: 'filled', scenario: 'login-error' },
  { group: 'Вход и регистрация', label: 'Пароль истёк', preview: 'filled', scenario: 'password-expired' },
  { group: 'Получение кода', label: 'Первый запрос', preview: 'loginSMS' },
  { group: 'Получение кода', label: 'Выбор способа', preview: 'channel' },
  { group: 'Получение кода', label: 'Ожидание ответа', preview: 'channel', scenario: 'slow-response' },
  { group: 'Получение кода', label: 'Отказ после выбора', preview: 'channel', scenario: 'delivery-error' },
  { group: 'Получение кода', label: 'Ошибка сети', preview: 'loginSMS', scenario: 'connection-error' },
  { group: 'Ввод и проверка', label: 'СМС', preview: 'code', scenario: 'sms' },
  { group: 'Ввод и проверка', label: 'Telegram', preview: 'code', scenario: 'telegram' },
  { group: 'Ввод и проверка', label: 'Звонок', preview: 'code', scenario: 'flashcall' },
  { group: 'Ввод и проверка', label: 'Звонок и резервное СМС', preview: 'code' },
  { group: 'Ввод и проверка', label: 'Доставка не подтверждена', preview: 'code', scenario: 'delivery-uncertain' },
  { group: 'Ввод и проверка', label: 'Повтор через секунду', preview: 'code', scenario: 'short-timer' },
  { group: 'Ввод и проверка', label: 'Код истёк', preview: 'code', scenario: 'code-expired' },
  { group: 'Ввод и проверка', label: 'Ошибка проверки', preview: 'code', scenario: 'verification-error' },
  { group: 'Новый пароль', label: 'Требования к паролю', preview: 'password' },
  { group: 'Новый пароль', label: 'Пароли не совпадают', preview: 'mismatch' },
  { group: 'Новый пароль', label: 'Подтверждение истекло', preview: 'password', scenario: 'confirmation-expired' },
  { group: 'Новый пароль', label: 'Ошибка сохранения', preview: 'password', scenario: 'save-error' },
  { group: 'Форма и проверка', label: 'Повтор открытия', preview: 'start', scenario: 'form-error' },
  { group: 'Форма и проверка', label: 'Без SmartCaptcha', preview: 'loginSMS', scenario: 'captcha-off' },
  { group: 'Форма и проверка', label: 'Проверка и отмена', preview: 'loginSMS', scenario: 'captcha-challenge' },
  { group: 'Форма и проверка', label: 'Ошибка SmartCaptcha', preview: 'loginSMS', scenario: 'captcha-error' },
];

function AuthGallery({ initial }: { initial?: string }) {
  const [success, setSuccess] = useState(false);
  return <>
    <CaseGallery title="Авторизация" examples={cases} initial={cases.find(item => item.label === initial)}
      description="Телефон 0000000000, пароль demo123, код 1234. Выберите состояние и пройдите проверку. Звонки, СМС и SmartCaptcha имитируются локально.">
      {({ preview, scenario }, close) => <AuthDialog city="Тольятти" preview={preview} scenario={scenario}
        onClose={() => { setSuccess(false); close(); }} onComplete={() => { setSuccess(true); close(); }} />}
    </CaseGallery>
    {success && <p className="ds-case-note" role="status">Вход выполнен</p>}
  </>;
}

const meta = {
  title: 'Дизайн-система/Авторизация',
  component: AuthGallery,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof AuthGallery>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Формы и состояния' };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile, args: { initial: 'Без данных' } };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet, args: { initial: 'Регистрация и согласия' } };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop, args: { initial: 'Телефон и пароль' } };

export const Channel: Story = {
  name: 'Способ связи и блокировка', args: { initial: 'Ожидание ответа' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const sms = await body.findByRole('radio', { name: 'СМС' });
    await expect(sms).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(sms);
    await userEvent.keyboard('{ArrowRight}');
    await expect(body.getByRole('radio', { name: 'Telegram' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(sms).toBeDisabled();
    await expect(await body.findByText('Введите 4 цифры из Telegram', {}, { timeout: 2500 })).toBeVisible();
  },
};
export const Partial: Story = {
  name: 'Частично введённый код', args: { initial: 'СМС' },
  play: async ({ canvasElement, userEvent }) => {
    const cells = await within(canvasElement.ownerDocument.body).findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.keyboard('12');
    await expect(cells[1]).toHaveValue('2');
    await expect(cells[2]).toHaveFocus();
  },
};
export const Paste: Story = {
  name: 'Вставка кода и проверка', args: { initial: 'Telegram' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const cells = await body.findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.paste('1234');
    await expect(await body.findByText('Вход выполнен')).toBeVisible();
  },
};
export const Mismatch: Story = {
  name: 'Повтор пароля', args: { initial: 'Пароли не совпадают' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const submit = await body.findByRole('button', { name: 'Сохранить пароль' });
    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(submit);
    await waitFor(() => expect(body.getByRole('alertdialog')).toHaveTextContent('Пароли не совпадают'));
    await userEvent.click(body.getByRole('button', { name: 'Закрыть уведомление' }));
    const repeat = await body.findByLabelText('Повторите пароль');
    await userEvent.clear(repeat);
    await userEvent.type(repeat, 'demo123');
    await userEvent.click(submit);
    await expect(await body.findByText('Пароль обновлён')).toBeVisible();
  },
};

const guest = () => <Storefront path="/togliatti/menu/pizza" initialCounts={{ '135': 1 }} authenticated={false} />;
async function openCheckout({ canvasElement, userEvent }: Parameters<NonNullable<Story['play']>>[0]) {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(await body.findByRole('button', { name: /Корзина, количество 1/ }));
  await userEvent.click(await body.findByRole('button', { name: 'Оформить заказ' }));
  return within(await body.findByRole('dialog', { name: 'Оформить заказ' }));
}

export const Delivery: Story = {
  name: 'Вход из доставки', globals: responsiveStoryGlobals.Desktop, render: guest,
  play: async context => {
    const checkout = await openCheckout(context);
    await context.userEvent.click(checkout.getByRole('button', { name: 'Выберите адрес' }));
    await expect(await within(context.canvasElement.ownerDocument.body).findByLabelText('Телефон')).toBeInTheDocument();
  },
};
export const Pickup: Story = {
  name: 'Вход из самовывоза', globals: responsiveStoryGlobals.Tablet, render: guest,
  play: async context => {
    const checkout = await openCheckout(context);
    await context.userEvent.click(checkout.getByLabelText('Самовывоз'));
    await context.userEvent.click(checkout.getByRole('button', { name: 'Выберите кафе' }));
    await expect(await within(context.canvasElement.ownerDocument.body).findByLabelText('Телефон')).toBeInTheDocument();
  },
};
export const PrivateLink: Story = {
  name: 'Гость в закрытом разделе', render: () => <Storefront path="/samara/profile" authenticated={false} />,
};
export const YandexSuccess: Story = {
  name: 'Возврат из Яндекс ID', render: () => <Storefront path="/togliatti?code=demo" yandexReturn="success" />,
};
export const YandexError: Story = {
  name: 'Ошибка Яндекс ID', render: () => <Storefront path="/togliatti?code=demo" yandexReturn="error" />,
};
