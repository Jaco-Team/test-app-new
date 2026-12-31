import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { authScenarios } from '../../model/authDemo';
import { ModalAuthPC } from './ModalAuthPC';

const meta = {
  title: 'Фичи / Авторизация / Мой Жако',
  component: ModalAuthPC,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Вводите только тестовые данные. Телефон `0000000000`, пароль `demo123`, код `1234`. Проверки локальные, без подключения SmartCaptcha, отправки СМС или звонков. Новый пароль действует для указанного номера до перезагрузки истории. Варианты с ошибками позволяют повторить действие.',
      },
    },
  },
  argTypes: {
    scenario: { name: 'Сценарий', control: 'select', options: authScenarios },
    auth: { control: false },
  },
  args: {
    city: 'Тольятти',
    scenario: 'standard',
    onClose: fn(),
    onComplete: fn(),
    onSessionStarted: fn(),
  },
  render: (args) => <ModalAuthPC {...args} />,
} satisfies Meta<typeof ModalAuthPC>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Password: Story = {
  name: 'Вход с тестовым паролем',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible()
    );
    const submit = await body.findByRole('button', { name: 'Войти' });
    await expect(body.queryByText(/Демо|demo123/)).toBeNull();
    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(submit);
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Укажите телефон и пароль'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    await userEvent.type(body.getByLabelText('Пароль'), 'demo123');
    await userEvent.click(
      body.getByRole('button', { name: 'Показать пароль' })
    );
    await expect(body.getByLabelText('Пароль')).toHaveAttribute('type', 'text');
    await userEvent.click(submit);
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce());
    await expect(args.onSessionStarted).toHaveBeenCalledOnce();
    await expect(args.onSessionStarted).toHaveBeenCalledWith(
      'start',
      true,
      false
    );
  },
};
export const Code: Story = {
  name: 'Вход по коду без отправки СМС',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible()
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Войти без пароля' })
    );
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    await expect(body.getByText(/При первом запросе за день/)).toBeVisible();
    await expect(body.queryByRole('radiogroup')).toBeNull();
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(
      await body.findByText(/Позвонить ещё раз через/)
    ).toBeVisible();
    await userEvent.click(
      body.getByRole('button', { name: 'Выбрать другой способ' })
    );
    const sms = body.getByRole('radio', { name: 'СМС' });
    await userEvent.click(sms);
    await userEvent.keyboard('{ArrowRight}');
    await expect(body.getByRole('radio', { name: 'Telegram' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await userEvent.keyboard('{ArrowLeft}');
    await expect(sms).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(await body.findByText('Введите 4 цифры из СМС')).toBeVisible();
    const cells = await body.findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.keyboard('1234');
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce());
    await expect(args.onSessionStarted).toHaveBeenCalledOnce();
    await expect(args.onSessionStarted).toHaveBeenCalledWith(
      'loginSMS',
      true,
      false
    );
  },
};

export const Registration: Story = {
  name: 'Регистрация с подтверждением согласий',
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible()
    );
    await userEvent.click(await body.findByLabelText('Регистрация'));
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    const send = body.getByRole('button', { name: 'Получить код' });
    await userEvent.click(
      body.getByRole('checkbox', { name: /Я даю согласие/ })
    );
    await expect(send).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(
      body.getByRole('checkbox', { name: /Я принимаю условия/ })
    );
    await expect(send).toHaveAttribute('aria-disabled', 'false');
    await userEvent.click(send);
    const cells = await body.findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.keyboard('0000');
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Код неверный'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await waitFor(() => expect(cells[0]).toHaveFocus());
    await expect(cells[0]).toHaveValue('');
    await userEvent.keyboard('1234');
    await expect(await body.findByText('Придумайте пароль')).toBeVisible();
    await expect(args.onSessionStarted).not.toHaveBeenCalled();
    await userEvent.type(body.getByLabelText('Новый пароль'), 'demo123');
    await userEvent.type(body.getByLabelText('Повторите пароль'), 'demo123');
    await userEvent.click(
      body.getByRole('button', { name: 'Сохранить пароль' })
    );
    await expect(await body.findByText('Аккаунт создан')).toBeVisible();
    await expect(args.onSessionStarted).toHaveBeenCalledOnce();
    await expect(args.onSessionStarted).toHaveBeenCalledWith(
      'register',
      true,
      true
    );
    await expect(args.onComplete).not.toHaveBeenCalled();
    await userEvent.click(body.getByRole('button', { name: 'Продолжить' }));
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce());
    await expect(args.onSessionStarted).toHaveBeenCalledOnce();

    await userEvent.click(
      await body.findByRole('button', { name: 'Открыть вход' })
    );
    await userEvent.type(await body.findByLabelText('Телефон'), '0000000000');
    await userEvent.type(body.getByLabelText('Пароль'), 'demo123{Enter}');
    await waitFor(() => expect(args.onSessionStarted).toHaveBeenCalledTimes(2));
    await expect(args.onSessionStarted).toHaveBeenLastCalledWith(
      'start',
      true,
      true
    );
  },
};

export const Recovery: Story = {
  name: 'Восстановление пароля',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible()
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Войти без пароля' })
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Не помню пароль' })
    );
    await expect(body.getByText('Восстановление пароля')).toBeVisible();
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    const cells = await body.findAllByLabelText(/Цифра кода/);
    await userEvent.click(cells[0]);
    await userEvent.keyboard('1234');
    const password = await body.findByLabelText('Новый пароль', {
      selector: 'input',
    });
    const repeat = body.getByLabelText('Повторите пароль');
    await userEvent.type(password, 'demo124');
    await userEvent.type(repeat, 'demo12');
    const save = body.getByRole('button', { name: 'Сохранить пароль' });
    await expect(save).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(save);
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Пароли не совпадают'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await userEvent.click(
      body.getAllByRole('button', { name: 'Показать пароль' })[0]
    );
    await expect(repeat).toHaveAttribute('type', 'text');
    await userEvent.type(repeat, '4');
    await userEvent.click(save);
    await expect(await body.findByText('Пароль обновлён')).toBeVisible();
    await expect(args.onSessionStarted).toHaveBeenCalledOnce();
    await expect(args.onSessionStarted).toHaveBeenCalledWith(
      'recovery',
      true,
      false
    );
    await expect(args.onComplete).not.toHaveBeenCalled();
    await userEvent.click(body.getByRole('button', { name: 'Закрыть вход' }));
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce());
    await expect(args.onSessionStarted).toHaveBeenCalledOnce();

    await userEvent.click(
      await body.findByRole('button', { name: 'Открыть вход' })
    );
    await userEvent.type(await body.findByLabelText('Телефон'), '0000000000');
    await userEvent.type(body.getByLabelText('Пароль'), 'demo123{Enter}');
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Неверный телефон или пароль'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await userEvent.clear(body.getByLabelText('Пароль'));
    await userEvent.type(body.getByLabelText('Пароль'), 'demo124{Enter}');
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledTimes(2));
    await expect(args.onSessionStarted).toHaveBeenCalledTimes(2);
  },
};

type PlayContext = Parameters<NonNullable<Story['play']>>[0];

async function requestCode(
  { canvasElement, userEvent }: PlayContext,
  recovery = false
) {
  const body = within(canvasElement.ownerDocument.body);
  const title = recovery ? 'Не помню пароль' : 'Войти без пароля';
  await userEvent.click(await body.findByRole('button', { name: title }));
  await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
  await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
  return body;
}

async function newPassword(context: PlayContext) {
  const body = await requestCode(context, true);
  const { userEvent } = context;
  await userEvent.click((await body.findAllByLabelText(/Цифра кода/))[0]);
  await userEvent.keyboard('1234');
  await userEvent.type(
    await body.findByLabelText('Новый пароль', { selector: 'input' }),
    'demo234'
  );
  await userEvent.type(body.getByLabelText('Повторите пароль'), 'demo234');
  await userEvent.click(body.getByRole('button', { name: 'Сохранить пароль' }));
  return body;
}

export const FormError: Story = {
  name: 'Ошибка открытия и повторная загрузка',
  globals: responsiveStoryGlobals.Mobile,
  args: { scenario: 'form-error' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByRole('alert')).toHaveTextContent(
      'Авторизация временно недоступна'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Попробовать снова' })
    );
    await expect(await body.findByLabelText('Телефон')).toBeInTheDocument();
  },
};

export const ExpiredPassword: Story = {
  name: 'Пароль истёк, переход к восстановлению',
  globals: responsiveStoryGlobals.Desktop,
  args: { scenario: 'password-expired' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.type(await body.findByLabelText('Телефон'), '0000000000');
    await userEvent.type(body.getByLabelText('Пароль'), 'demo123{Enter}');
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Срок действия пароля истёк'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(body.getByText('Восстановление пароля')).toBeVisible();
    await expect(body.getByLabelText('Телефон')).toHaveValue(
      '8 (000) 000-00-00'
    );
  },
};

export const Captcha: Story = {
  name: 'Проверка перед отправкой кода',
  globals: responsiveStoryGlobals.Tablet,
  args: { scenario: 'captcha-challenge' },
  play: async (context) => {
    const body = await requestCode(context);
    const prompt = await body.findByRole('dialog', {
      name: 'Проверка перед отправкой кода',
    });
    await context.userEvent.click(
      within(prompt).getByRole('button', { name: 'Я не робот' })
    );
    await expect(await body.findByText('Проверочный код')).toBeVisible();
  },
};

export const CaptchaCanceled: Story = {
  name: 'Отмена проверки, номер сохраняется',
  globals: responsiveStoryGlobals.Mobile,
  args: { scenario: 'captcha-challenge' },
  play: async (context) => {
    const body = await requestCode(context);
    await context.userEvent.click(
      await body.findByRole('button', { name: 'Отмена' })
    );
    await expect(body.getByLabelText('Телефон')).toHaveValue(
      '8 (000) 000-00-00'
    );
    await expect(
      body.getByRole('button', { name: 'Получить код' })
    ).toBeEnabled();
    await expect(body.queryByText('Проверочный код')).toBeNull();
  },
};

export const CaptchaError: Story = {
  name: 'Сбой проверки при регистрации',
  globals: responsiveStoryGlobals.Desktop,
  args: { scenario: 'captcha-error' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByLabelText('Регистрация'));
    await userEvent.type(body.getByLabelText('Телефон'), '0000000000');
    await userEvent.click(
      body.getByRole('checkbox', { name: /Я даю согласие/ })
    );
    await userEvent.click(
      body.getByRole('checkbox', { name: /Я принимаю условия/ })
    );
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Не удалось пройти проверку'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(
      body.getByRole('checkbox', { name: /Я даю согласие/ })
    ).toBeChecked();
    await expect(
      body.getByRole('checkbox', { name: /Я принимаю условия/ })
    ).toBeChecked();
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await userEvent.click(
      await body.findByRole('button', { name: 'Выбрать другой способ' })
    );
    await expect(
      body.getByRole('checkbox', { name: /Я принимаю условия/ })
    ).toBeChecked();
    await expect(body.getByRole('radiogroup')).toBeVisible();
  },
};

export const SelectChannel: Story = {
  name: 'Выбор способа доставки и смена номера',
  globals: responsiveStoryGlobals.Tablet,
  args: { scenario: 'channel-required' },
  play: async (context) => {
    const { userEvent } = context;
    const body = await requestCode(context);
    await expect(await body.findByRole('radiogroup')).toBeVisible();
    await expect(
      body.getByRole('button', { name: 'Получить код' })
    ).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(body.getByRole('radio', { name: 'СМС' }));
    await userEvent.keyboard('{ArrowLeft}');
    await expect(body.getByRole('radio', { name: 'Звонок' })).toHaveFocus();
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(await body.findByText(/Сейчас поступит звонок/)).toBeVisible();
    await userEvent.click(
      body.getByRole('button', { name: 'Выбрать другой способ' })
    );
    await userEvent.clear(body.getByLabelText('Телефон'));
    await expect(body.queryByRole('radiogroup')).toBeNull();
    await expect(body.getByText(/При первом запросе за день/)).toBeVisible();
  },
};

export const DeliveryError: Story = {
  name: 'Ошибка доставки и повтор через Telegram',
  globals: responsiveStoryGlobals.Desktop,
  args: { scenario: 'delivery-error' },
  play: async (context) => {
    const body = await requestCode(context);
    const { userEvent } = context;
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Не удалось получить код'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await userEvent.click(body.getByRole('radio', { name: 'Telegram' }));
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await expect(
      await body.findByText('Введите 4 цифры из Telegram')
    ).toBeVisible();
  },
};

export const UncertainSms: Story = {
  name: 'Доставка СМС не подтверждена',
  globals: responsiveStoryGlobals.Mobile,
  args: { scenario: 'delivery-uncertain' },
  play: async (context) => {
    const body = await requestCode(context);
    await expect(await body.findByText(/Если СМС пришла/)).toBeVisible();
    await expect(body.getByText(/Отправить ещё раз через/)).toBeVisible();
    await expect(body.getAllByLabelText(/Цифра кода/)).toHaveLength(4);
  },
};

export const Resend: Story = {
  name: 'Таймер и запрос нового кода',
  globals: responsiveStoryGlobals.Tablet,
  args: { scenario: 'short-timer' },
  play: async (context) => {
    const body = await requestCode(context);
    await expect(
      await body.findByText(/Отправить ещё раз через 00:01/)
    ).toBeVisible();
    await context.userEvent.click(
      await body.findByRole(
        'button',
        { name: 'Отправить ещё раз' },
        { timeout: 3000 }
      )
    );
    await expect(body.getByLabelText('Телефон')).toHaveValue(
      '8 (000) 000-00-00'
    );
    await expect(body.getByRole('radiogroup')).toBeVisible();
  },
};

export const ExpiredCode: Story = {
  name: 'Истёкший код и новый запрос',
  globals: responsiveStoryGlobals.Mobile,
  args: { scenario: 'code-expired' },
  play: async (context) => {
    const body = await requestCode(context);
    const { userEvent, args } = context;
    await userEvent.click((await body.findAllByLabelText(/Цифра кода/))[0]);
    await userEvent.keyboard('1234');
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Срок действия кода истёк'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await userEvent.click(body.getByRole('radio', { name: 'СМС' }));
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await userEvent.click((await body.findAllByLabelText(/Цифра кода/))[0]);
    await userEvent.keyboard('1234');
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce());
  },
};

export const ConfirmationExpired: Story = {
  name: 'Истекло подтверждение номера, повторный ввод пароля',
  globals: responsiveStoryGlobals.Desktop,
  args: { scenario: 'confirmation-expired' },
  play: async (context) => {
    const { userEvent } = context;
    const body = await newPassword(context);
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Запросите код ещё раз'
    );
    await expect(context.args.onSessionStarted).not.toHaveBeenCalled();
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(body.getByLabelText('Телефон')).toHaveValue(
      '8 (000) 000-00-00'
    );
    await userEvent.click(body.getByRole('radio', { name: 'СМС' }));
    await userEvent.click(body.getByRole('button', { name: 'Получить код' }));
    await userEvent.click((await body.findAllByLabelText(/Цифра кода/))[0]);
    await userEvent.keyboard('1234');
    const password = await body.findByLabelText('Новый пароль', {
      selector: 'input',
    });
    const repeat = body.getByLabelText('Повторите пароль');
    await expect(password).toHaveValue('');
    await expect(repeat).toHaveValue('');
    await expect(
      body.getByRole('button', { name: 'Сохранить пароль' })
    ).toHaveAttribute('aria-disabled', 'true');
    await userEvent.type(password, 'demo567');
    await userEvent.type(repeat, 'demo567');
    await userEvent.click(
      body.getByRole('button', { name: 'Сохранить пароль' })
    );
    await expect(await body.findByText('Пароль обновлён')).toBeVisible();
    await expect(context.args.onSessionStarted).toHaveBeenCalledOnce();
    await expect(context.args.onSessionStarted).toHaveBeenCalledWith(
      'recovery',
      true,
      false
    );
  },
};

export const SaveError: Story = {
  name: 'Ошибка сохранения и повтор',
  globals: responsiveStoryGlobals.Tablet,
  args: { scenario: 'save-error' },
  play: async (context) => {
    const body = await newPassword(context);
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Не удалось сохранить пароль'
    );
    await expect(context.args.onSessionStarted).not.toHaveBeenCalled();
    await context.userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(body.getByLabelText('Повторите пароль')).toHaveValue(
      'demo234'
    );
    await context.userEvent.click(
      body.getByRole('button', { name: 'Сохранить пароль' })
    );
    await expect(await body.findByText('Пароль обновлён')).toBeVisible();
  },
};

export const Pending: Story = {
  name: 'Блокировка запроса и закрытие во время отправки',
  globals: responsiveStoryGlobals.Desktop,
  args: { scenario: 'slow-response' },
  play: async (context) => {
    const { userEvent, args } = context;
    const body = await requestCode(context);
    await expect(
      body.getByRole('button', { name: 'Отправляем…' })
    ).toBeDisabled();
    await expect(body.getByLabelText('Телефон')).toHaveAttribute('readonly');
    await userEvent.click(body.getByRole('button', { name: 'Закрыть вход' }));
    await userEvent.click(
      await body.findByRole('button', { name: 'Открыть вход' })
    );
    await expect(await body.findByLabelText('Телефон')).toHaveValue('');

    // Если запрос из закрытого окна всё-таки выполнился, здесь появится выбор канала.
    await requestCode(context);
    const cells = await body.findAllByLabelText(
      /Цифра кода/,
      {},
      { timeout: 3000 }
    );
    await userEvent.click(cells[0]);
    await userEvent.keyboard('1234');
    await expect(cells[0]).toBeDisabled();
    await expect(
      body.getByRole('button', { name: 'Выбрать другой способ' })
    ).toBeDisabled();
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce(), {
      timeout: 3000,
    });
  },
};

export const AgreementLinks: Story = {
  name: 'Городские ссылки из регистрации',
  globals: responsiveStoryGlobals.Mobile,
  args: { city: 'Самара', onDocument: fn() },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByLabelText('Регистрация'));
    const consent = body.getByRole('link', { name: 'согласие' });
    const offer = body.getByRole('link', { name: 'оферты' });
    await expect(consent).toHaveAttribute('href', '/samara/legal');
    await expect(offer).toHaveAttribute('href', '/samara/publichnaya-oferta');
    await userEvent.click(consent);
    await expect(args.onDocument).toHaveBeenCalledWith('legal');
    await userEvent.click(offer);
    await expect(args.onDocument).toHaveBeenCalledWith('publichnaya-oferta');
    await expect(
      body.getByRole('checkbox', { name: /Я принимаю условия/ })
    ).not.toBeChecked();
  },
};
