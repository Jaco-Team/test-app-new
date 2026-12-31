import { test, expect, type Page } from '@playwright/test';

const phone = '89990000001';
const secondPhone = '89990000002';
const choice = {
  st: false,
  error_code: 'delivery_channel_required',
  channel_selection_required: true,
};

type AuthBody = Record<string, string>;
type AuthReply = import('../../site/shared/api/responses').AuthResponse;

async function mockAuth(
  page: Page,
  reply: (body: AuthBody, attempt: number) => AuthReply | Promise<AuthReply>
) {
  const requests: AuthBody[] = [];
  // Вместе с тестовым API изолируем и внешний виджет, если сборка содержит ключ.
  await page.route(
    'https://smartcaptcha.cloud.yandex.ru/captcha.js*',
    (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: `
      const callbacks = new Map();
      window.smartCaptcha = {
        render: () => 1,
        destroy: () => callbacks.clear(),
        subscribe(id, name, fn) { callbacks.set(name, fn); return () => callbacks.delete(name); },
        execute() { queueMicrotask(() => callbacks.get('success')?.('test-token')); },
      };
      window.__onSmartCaptchaReady();
    `,
      })
  );
  for (const endpoint of ['profile', 'zakazy', 'promokody']) {
    await page.route('**/' + endpoint, (route) =>
      route.fulfill({
        json: {
          st: true,
          user: { name: 'Тест', login: phone },
          streets: [],
          order_list: [],
        },
      })
    );
  }
  await page.route('**/auth', async (route) => {
    const body = Object.fromEntries(
      new URLSearchParams(route.request().postData() ?? '')
    );
    let response: AuthReply = { st: true };
    if (
      [
        'site_login',
        'create_profile',
        'sendsmsrp',
        'check_profile',
        'check_recovery_code',
        'set_recovery_pwd',
      ].includes(body.type)
    ) {
      requests.push(body);
      response = await reply(body, requests.length);
    }
    await route.fulfill({ json: response });
  });
  return requests;
}

async function openForm(page: Page, width: number, flow = 'login') {
  await page.setViewportSize({ width, height: width <= 667 ? 844 : 960 });
  await page.addInitScript(() => {
    localStorage.setItem('modalGoupVK', 'show');
    localStorage.setItem('setCookie', 'true');
    localStorage.setItem(
      'setCity',
      JSON.stringify({ name: 'Тольятти', link: 'togliatti' })
    );
  });
  await page.goto('/togliatti');
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Да, верно' }),
    (button) => button.click()
  );
  if (width <= 667) {
    await page.getByRole('button', { name: 'Открыть меню' }).click();
    await page.getByText('Аккаунт', { exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  }
  const form = page.locator(
    '.ContainerModalAuthMobile:visible, .ContainerModalAuthPC:visible'
  );
  if (flow === 'password') return form;
  if (flow === 'register') {
    await form.getByRole('switch').click();
  } else {
    await form
      .getByText(flow === 'login' ? 'Войти без пароля' : 'Не помню пароль', {
        exact: true,
      })
      .click();
  }
  return form;
}

for (const width of [1440, 820, 390]) {
  test(
    'первая попытка и смена способа при активном таймере, ширина ' + width,
    async ({ page }) => {
      const requests = await mockAuth(page, (body) => ({
        st: true,
        type:
          body.delivery_channel === 'auto' ? 'voice' : body.delivery_channel,
        sms_fallback: body.delivery_channel === 'auto',
        retry_after: 45,
      }));
      const form = await openForm(page, width);
      await form.getByLabel('Телефон').fill(phone);
      await expect(
        form.getByText(/При первом запросе за день мы позвоним/)
      ).toBeVisible();
      await expect(form.getByRole('radio')).toHaveCount(0);
      expect(requests).toHaveLength(0);

      const submit = form.getByRole('button', { name: 'Получить код' });
      await submit.click();
      await expect(
        form.getByText(/последние 4 цифры номера.*тот же код из СМС/)
      ).toBeVisible();
      await expect(form.getByText(/Позвонить ещё раз через/)).toBeVisible();
      expect(requests.map((r) => r.delivery_channel)).toEqual(['auto']);

      await form.getByRole('button', { name: 'Выбрать другой способ' }).click();
      await expect(form.getByRole('radio')).toHaveCount(3);
      await expect(form.getByRole('radio', { checked: true })).toHaveCount(0);
      await expect(submit).toBeDisabled();
      if (width === 1440) {
        await form.getByRole('radio', { name: 'СМС' }).focus();
        await page.keyboard.press('ArrowRight');
        await expect(
          form.getByRole('radio', { name: 'Telegram' })
        ).toBeChecked();
      } else {
        await form.getByRole('radio', { name: 'Telegram' }).click();
      }
      await submit.click();
      await expect(form.getByText('Введите 4 цифры из Telegram')).toBeVisible();
      await form.getByRole('button', { name: 'Выбрать другой способ' }).click();
      await form.getByRole('radio', { name: 'Звонок' }).click();
      await submit.click();
      await expect(form.locator('.resetCodeHint')).toHaveText(
        /последние 4 цифры номера/
      );
      await expect(form.locator('.resetCodeHint')).not.toContainText('СМС');
      expect(requests.map((r) => r.delivery_channel)).toEqual([
        'auto',
        'telegram',
        'voice',
      ]);
    }
  );
}

test('повторный запрос с чистой сессии, смена номера и ответ с фактическим каналом', async ({
  page,
}) => {
  const requests = await mockAuth(page, (body) => {
    if (body.number === secondPhone)
      return { st: true, type: 'voice', retry_after: 22 };
    if (body.delivery_channel === 'auto') return choice;
    return {
      st: false,
      code_sent: true,
      type: 'voice',
      sms_fallback: true,
      retry_after: 27,
    };
  });
  const form = await openForm(page, 1440, 'recovery');
  const input = form.getByLabel('Телефон');
  const submit = form.getByRole('button', { name: 'Получить код' });
  await input.fill(phone);
  await submit.click();
  await expect(form.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(submit).toBeDisabled();
  await form.getByRole('radio', { name: 'СМС' }).click();
  await submit.click();
  await expect(form.getByText(/последние 4 цифры номера/)).toBeVisible();
  await expect(form.getByText(/тот же код из СМС/)).toBeVisible();
  await expect(form.getByText(/Позвонить ещё раз через 00:2/)).toBeVisible();
  await form.getByRole('button', { name: 'Выбрать другой способ' }).click();
  await input.fill(secondPhone);
  await expect(form.getByRole('radio')).toHaveCount(0);
  await submit.click();
  await expect(form.getByText(/последние 4 цифры номера/)).toBeVisible();
  expect(requests.map((r) => [r.number, r.type, r.delivery_channel])).toEqual([
    [phone, 'sendsmsrp', 'auto'],
    [phone, 'sendsmsrp', 'sms'],
    [secondPhone, 'sendsmsrp', 'auto'],
  ]);
});

test('после отказа звонка и резервной СМС регистрация открывает выбор и сохраняет согласия', async ({
  page,
}) => {
  const requests = await mockAuth(page, (body) => {
    if (body.type === 'check_recovery_code')
      return { st: true, reset_token: 'test-token' };
    if (body.delivery_channel === 'auto') {
      return {
        ...choice,
        error_code: 'delivery_failed',
        type: 'sms',
        text: 'Не удалось доставить код. Выберите способ ещё раз.',
      };
    }
    return { st: true, type: 'sms', retry_after: 10 };
  });
  const form = await openForm(page, 390, 'register');
  await expect(form.getByRole('link', { name: 'согласие' })).toHaveAttribute(
    'href',
    '/togliatti/legal'
  );
  await expect(form.getByRole('link', { name: 'оферты' })).toHaveAttribute(
    'href',
    '/togliatti/publichnaya-oferta'
  );
  const submit = form.getByRole('button', { name: 'Получить код' });
  await form.getByLabel('Телефон').fill(phone);
  await expect(submit).toBeDisabled();
  for (const box of await form.locator('.authConsents input').all())
    await box.check();
  await submit.click();
  await expect(
    page.getByText('Не удалось доставить код. Выберите способ ещё раз.')
  ).toBeVisible();
  await page.locator('.modalAlertMobile:visible button').click();
  await expect(form.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(submit).toBeDisabled();
  await form.getByRole('radio', { name: 'СМС' }).click();
  await submit.click();
  await expect(form.getByText('Введите 4 цифры из СМС')).toBeVisible();
  await form.locator('.resetCodeCell').first().pressSequentially('1234');
  await expect(
    form.getByText('Придумайте пароль', { exact: true })
  ).toBeVisible();
  expect(requests.map((r) => [r.type, r.intent, r.delivery_channel])).toEqual([
    ['sendsmsrp', 'register', 'auto'],
    ['sendsmsrp', 'register', 'sms'],
    ['check_recovery_code', 'register', undefined],
  ]);
});

for (const responseType of ['sms', 'voice']) {
  test(
    'резервная СМС подтверждается в том же поле, ответ сервера ' + responseType,
    async ({ page }) => {
      const requests = await mockAuth(page, (body) => {
        if (body.type === 'check_recovery_code')
          return { st: true, reset_token: 'test-token' };
        return {
          st: true,
          type: responseType,
          sms_fallback: responseType === 'voice',
          retry_after: 30,
        };
      });
      const form = await openForm(page, 390, 'recovery');
      await form.getByLabel('Телефон').fill(phone);
      await form.getByRole('button', { name: 'Получить код' }).click();
      const hint = form.locator('.resetCodeHint');
      if (responseType === 'sms') {
        await expect(hint).toHaveText('Введите 4 цифры из СМС');
      } else {
        await expect(hint).toContainText('тот же код из СМС');
      }
      await form.locator('.resetCodeCell').first().pressSequentially('1234');
      await expect(
        form.getByText('Новый пароль', { exact: true }).first()
      ).toBeVisible();
      expect(requests.map((r) => [r.type, r.delivery_channel, r.cod])).toEqual([
        ['sendsmsrp', 'auto', undefined],
        ['check_recovery_code', undefined, '1234'],
      ]);
    }
  );
}

test('при неподтверждённой СМС доступен тот же ввод кода и смена способа', async ({
  page,
}) => {
  const requests = await mockAuth(page, (body) => {
    if (body.type === 'check_recovery_code')
      return { st: true, reset_token: 'test-token' };
    return {
      st: false,
      type: 'sms',
      error_code: 'delivery_uncertain',
      retry_after: 35,
    };
  });
  const form = await openForm(page, 390, 'recovery');
  await form.getByLabel('Телефон').fill(phone);
  await form.getByRole('button', { name: 'Получить код' }).click();
  await expect(form.locator('.resetCodeHint')).toHaveText(
    'Если СМС пришла, введите четыре цифры из сообщения. Можно выбрать другой способ.'
  );
  await expect(
    form.getByRole('button', { name: 'Выбрать другой способ' })
  ).toBeVisible();
  await expect(form.getByText(/Отправить ещё раз через/)).toBeVisible();
  await form.locator('.resetCodeCell').first().pressSequentially('1234');
  await expect(
    form.getByText('Новый пароль', { exact: true }).first()
  ).toBeVisible();
  expect(requests.map((r) => [r.type, r.delivery_channel, r.cod])).toEqual([
    ['sendsmsrp', 'auto', undefined],
    ['check_recovery_code', undefined, '1234'],
  ]);
});

test('поздний ответ закрытой формы не открывает ввод кода для другого номера', async ({
  page,
}) => {
  const { promise: firstResponse, resolve: completeFirst } =
    Promise.withResolvers<AuthReply>();
  const requests = await mockAuth(page, (body) =>
    body.number === phone
      ? firstResponse
      : { st: true, type: 'voice', retry_after: 25 }
  );
  const form = await openForm(page, 1440);
  await form.getByLabel('Телефон').fill(phone);
  await form.getByRole('button', { name: 'Получить код' }).click();
  await expect.poll(() => requests.length).toBe(1);
  await form.locator('.closeButton').click();
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await form.getByText('Войти без пароля', { exact: true }).click();
  await form.getByLabel('Телефон').fill(secondPhone);
  const oldResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/auth') &&
      response.request().postData()?.includes('type=create_profile') === true
  );
  completeFirst({ st: true, type: 'voice', retry_after: 90 });
  await oldResponse;
  await form.getByRole('button', { name: 'Получить код' }).click();
  await expect(form.getByText(/последние 4 цифры номера/)).toBeVisible();
  expect(requests.map((r) => r.number)).toEqual([phone, secondPhone]);
});

test('вход по паролю сохраняет сессию только после успешного ответа', async ({
  page,
}) => {
  const calls = await mockAuth(page, () => ({
    st: true,
    token: 'test-password',
    name: 'Тест',
  }));
  const form = await openForm(page, 1026, 'password');
  const dialog = page.locator('.home-auth .MuiPaper-root');
  const height = await dialog.evaluate(
    (element) => element.getBoundingClientRect().height
  );
  await form.getByRole('switch').click();
  await expect(form.locator('.authConsents')).toBeVisible();
  expect(
    await dialog.evaluate((element) => element.getBoundingClientRect().height)
  ).toBe(height);
  await form.getByRole('switch').click();
  await form.getByLabel('Телефон').fill(phone);
  await form.getByLabel('Пароль', { exact: true }).fill('test123');
  await form.getByLabel('Пароль', { exact: true }).press('Enter');
  await expect(form).toHaveCount(0);
  expect(calls).toMatchObject([
    { type: 'site_login', number: phone, pwd: 'test123' },
  ]);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(
    'test-password'
  );
});

test('после неверного кода можно ввести новый код без повторной отправки', async ({
  page,
}) => {
  const calls = await mockAuth(page, (request) => {
    if (request.type === 'create_profile')
      return { st: true, type: 'sms', retry_after: 25 };
    if (request.cod === '0000') return { st: false, text: 'Неверный код' };
    return { st: true, token: 'test-login', name: 'Тест' };
  });
  const form = await openForm(page, 820);
  await form.getByLabel('Телефон').fill(phone);
  await form.getByRole('button', { name: 'Получить код' }).click();
  const first = form.locator('.resetCodeCell').first();
  await first.pressSequentially('0000');
  await expect(page.getByRole('alertdialog')).toHaveText(/Неверный код/);
  await page.getByRole('button', { name: 'Закрыть уведомление' }).click();
  await expect(first).toHaveValue('');
  await first.pressSequentially('1234');
  await expect(form).toHaveCount(0);
  expect(calls.map((request) => request.type)).toEqual([
    'create_profile',
    'check_profile',
    'check_profile',
  ]);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(
    'test-login'
  );
});

for (const flow of ['register', 'recovery']) {
  test('сохранение пароля и завершение входа — ' + flow, async ({ page }) => {
    const calls = await mockAuth(page, (request) => {
      if (request.type === 'check_recovery_code')
        return { st: true, reset_token: 'test-reset' };
      if (request.type === 'set_recovery_pwd')
        return { st: true, token: 'test-saved', name: 'Тест' };
      return { st: true, type: 'sms', retry_after: 25 };
    });
    const form = await openForm(page, flow === 'register' ? 320 : 991, flow);
    await form.getByLabel('Телефон').fill(phone);
    for (const box of await form.locator('.authConsents input').all())
      await box.check();
    await form.getByRole('button', { name: 'Получить код' }).click();
    await form.locator('.resetCodeCell').first().pressSequentially('1234');
    await form.getByLabel('Новый пароль', { exact: true }).fill('test123');
    await form.getByLabel('Повторите пароль').fill('test123');
    await form.getByRole('button', { name: 'Сохранить пароль' }).click();
    await expect(form.getByText('Вы вошли в аккаунт.')).toBeVisible();
    expect(calls[2]).toMatchObject({
      type: 'set_recovery_pwd',
      reset_token: 'test-reset',
      pwd: 'test123',
    });
    expect(calls[2].intent).toBe(flow === 'register' ? 'register' : undefined);
    await form.getByRole('button', { name: 'Продолжить' }).click();
    await expect(form).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(
      'test-saved'
    );
  });
}
