import { test, expect } from '@playwright/test';

const phone = '89990000001';
const secondPhone = '89990000002';
const choice = {
  st: false,
  error_code: 'delivery_channel_required',
  channel_selection_required: true,
};

async function mockAuth(page, reply) {
  const requests = [];
  await page.route('**/auth', async (route) => {
    const body = Object.fromEntries(new URLSearchParams(route.request().postData()));
    let response = { st: true };
    if (['create_profile', 'sendsmsrp', 'check_profile', 'check_recovery_code'].includes(body.type)) {
      requests.push(body);
      response = await reply(body, requests.length);
    }
    if (response === 'disconnect') return route.abort('connectionreset');
    if (response?.httpStatus) {
      return route.fulfill({status: response.httpStatus, headers: {'access-control-expose-headers': 'Retry-After', ...response.headers}, json: response.body});
    }
    await route.fulfill({ json: response });
  });
  return requests;
}

async function openForm(page, width, flow = 'login') {
  await page.setViewportSize({ width, height: width <= 667 ? 844 : 960 });
  await page.addInitScript(() => {
    localStorage.setItem('modalGoupVK', 'show');
    localStorage.setItem('setCookie', 'true');
    localStorage.setItem('setCity', JSON.stringify({ name: 'Тольятти', link: 'togliatti' }));
  });
  await page.goto('/togliatti');
  await page.addLocatorHandler(page.getByRole('button', { name: 'Да, верно' }), (button) => button.click());
  if (width <= 667) {
    await page.locator('.headerMobile .MuiToolbar-root > svg').click();
    await page.getByText('Аккаунт', { exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  }
  const form = page.locator('.ContainerModalAuthMobile:visible, .ContainerModalAuthPC:visible');
  if (flow === 'register') {
    await form.getByRole('switch').click();
  } else {
    await form.getByText(flow === 'login' ? 'Войти без пароля' : 'Не помню пароль', { exact: true }).click();
  }
  return form;
}

for (const width of [1440, 820, 390]) {
  test('первая попытка и смена способа при активном таймере, ширина ' + width, async ({ page }) => {
    const requests = await mockAuth(page, (body) => ({
      st: true,
      type: body.delivery_channel === 'auto' ? 'voice' : body.delivery_channel,
      sms_fallback: body.delivery_channel === 'auto',
      retry_after: 45,
    }));
    const form = await openForm(page, width);
    await form.getByLabel('Телефон').fill(phone);
    await expect(form.getByText(/При первом запросе за день мы позвоним/)).toBeVisible();
    await expect(form.getByRole('radio')).toHaveCount(0);
    expect(requests).toHaveLength(0);

    const submit = form.getByRole('button', { name: 'Получить код' });
    await submit.click();
    await expect(form.getByText(/последние 4 цифры номера.*тот же код из СМС/)).toBeVisible();
    await expect(form.getByText(/Позвонить ещё раз через/)).toBeVisible();
    expect(requests.map((r) => r.delivery_channel)).toEqual(['auto']);

    await form.getByRole('button', { name: 'Выбрать другой способ' }).click();
    await expect(form.getByRole('radio')).toHaveCount(3);
    await expect(form.getByRole('radio', { checked: true })).toHaveCount(0);
    await expect(submit).toBeDisabled();
    if (width === 1440) {
      await form.getByRole('radio', { name: 'СМС' }).focus();
      await page.keyboard.press('ArrowRight');
      await expect(form.getByRole('radio', { name: 'Telegram' })).toBeChecked();
    } else {
      await form.getByRole('radio', { name: 'Telegram' }).click();
    }
    await submit.click();
    await expect(form.getByText('Введите 4 цифры из Telegram')).toBeVisible();
    await form.getByRole('button', { name: 'Выбрать другой способ' }).click();
    await form.getByRole('radio', { name: 'Звонок' }).click();
    await submit.click();
    await expect(form.locator('.resetCodeHint')).toHaveText(/последние 4 цифры номера/);
    await expect(form.locator('.resetCodeHint')).not.toContainText('СМС');
    expect(requests.map((r) => r.delivery_channel)).toEqual(['auto', 'telegram', 'voice']);
  });
}

test('повторный запрос с чистой сессии, смена номера и ответ с фактическим каналом', async ({ page }) => {
  const requests = await mockAuth(page, (body) => {
    if (body.number === secondPhone) return { st: true, type: 'voice', retry_after: 22 };
    if (body.delivery_channel === 'auto') return choice;
    return { st: false, code_sent: true, type: 'voice', sms_fallback: true, retry_after: 27 };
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

test('после отказа звонка и резервной СМС регистрация открывает выбор и сохраняет согласия', async ({ page }) => {
  const requests = await mockAuth(page, (body) => {
    if (body.type === 'check_recovery_code') return { st: true, reset_token: 'test-token' };
    if (body.delivery_channel === 'auto') {
      return { ...choice, error_code: 'delivery_failed', type: 'sms', text: 'Не удалось доставить код. Выберите способ ещё раз.' };
    }
    return { st: true, type: 'sms', retry_after: 10 };
  });
  const form = await openForm(page, 390, 'register');
  const submit = form.getByRole('button', { name: 'Получить код' });
  await form.getByLabel('Телефон').fill(phone);
  await expect(submit).toBeDisabled();
  for (const box of await form.locator('.authConsents input').all()) await box.check();
  await submit.click();
  await expect(page.getByText('Не удалось доставить код. Выберите способ ещё раз.')).toBeVisible();
  await page.locator('.modalAlertMobile:visible button').click();
  await expect(form.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(submit).toBeDisabled();
  await form.getByRole('radio', { name: 'СМС' }).click();
  await submit.click();
  await expect(form.getByText('Введите 4 цифры из СМС')).toBeVisible();
  await form.locator('.resetCodeCell').first().pressSequentially('1234');
  await expect(form.getByText('Придумайте пароль', { exact: true })).toBeVisible();
  expect(requests.map((r) => [r.type, r.intent, r.delivery_channel])).toEqual([
    ['sendsmsrp', 'register', 'auto'],
    ['sendsmsrp', 'register', 'sms'],
    ['check_recovery_code', 'register', undefined],
  ]);
});

for (const responseType of ['sms', 'voice']) {
  test('резервная СМС подтверждается в том же поле, ответ сервера ' + responseType, async ({ page }) => {
    const requests = await mockAuth(page, (body) => {
      if (body.type === 'check_recovery_code') return { st: true, reset_token: 'test-token' };
      return { st: true, type: responseType, sms_fallback: responseType === 'voice', retry_after: 30 };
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
    await expect(form.getByText('Новый пароль', { exact: true }).first()).toBeVisible();
    expect(requests.map((r) => [r.type, r.delivery_channel, r.cod])).toEqual([
      ['sendsmsrp', 'auto', undefined],
      ['check_recovery_code', undefined, '1234'],
    ]);
  });
}

test('при неподтверждённой СМС доступен тот же ввод кода и смена способа', async ({ page }) => {
  const requests = await mockAuth(page, (body) => {
    if (body.type === 'check_recovery_code') return { st: true, reset_token: 'test-token' };
    return { st: false, type: 'sms', error_code: 'delivery_uncertain', retry_after: 35 };
  });
  const form = await openForm(page, 390, 'recovery');
  await form.getByLabel('Телефон').fill(phone);
  await form.getByRole('button', { name: 'Получить код' }).click();
  await expect(form.locator('.resetCodeHint')).toHaveText(
    'Если СМС пришла, введите четыре цифры из сообщения. Можно выбрать другой способ.'
  );
  await expect(form.getByRole('button', { name: 'Выбрать другой способ' })).toBeVisible();
  await expect(form.getByText(/Отправить ещё раз через/)).toBeVisible();
  await form.locator('.resetCodeCell').first().pressSequentially('1234');
  await expect(form.getByText('Новый пароль', { exact: true }).first()).toBeVisible();
  expect(requests.map((r) => [r.type, r.delivery_channel, r.cod])).toEqual([
    ['sendsmsrp', 'auto', undefined],
    ['check_recovery_code', undefined, '1234'],
  ]);
});

test('поздний ответ закрытой формы не открывает ввод кода для другого номера', async ({ page }) => {
  let completeFirst;
  const firstResponse = new Promise((resolve) => { completeFirst = resolve; });
  const requests = await mockAuth(page, (body) =>
    body.number === phone ? firstResponse : { st: true, type: 'voice', retry_after: 25 }
  );
  const form = await openForm(page, 1440);
  await form.getByLabel('Телефон').fill(phone);
  await form.getByRole('button', { name: 'Получить код' }).click();
  await expect.poll(() => requests.length).toBe(1);
  await form.locator('.closeButton').click();
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await form.getByText('Войти без пароля', { exact: true }).click();
  await form.getByLabel('Телефон').fill(secondPhone);
  const oldResponse = page.waitForResponse((response) =>
    response.url().endsWith('/auth') && response.request().postData()?.includes('type=create_profile')
  );
  completeFirst({ st: true, type: 'voice', retry_after: 90 });
  await oldResponse;
  await form.getByRole('button', { name: 'Получить код' }).click();
  await expect(form.getByText(/последние 4 цифры номера/)).toBeVisible();
  expect(requests.map((r) => r.number)).toEqual([phone, secondPhone]);
});

test('после обрыва ответа без пароля можно ввести уже полученный код без повторной отправки', async ({ page }) => {
  const requests = await mockAuth(page, body => body.type === 'check_profile'
    ? { st: false, text: 'Тестовый код отклонён' } : 'disconnect');
  const form = await openForm(page, 390);
  await form.getByLabel('Телефон').fill(phone);
  await form.getByRole('button', {name: 'Получить код'}).click();
  await expect(form.locator('.resetCodeHint')).toHaveText(/Не удалось получить ответ сервера/);
  await expect(form.getByRole('button', {name: 'Выбрать другой способ'})).toHaveCount(0);
  await expect(form.getByText(/Запросить код ещё раз через/)).toBeVisible();
  expect(requests.map(r => [r.type, r.delivery_channel])).toEqual([['create_profile', 'auto']]);
  await form.locator('.resetCodeCell').first().pressSequentially('1234');
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toMatchObject({type: 'check_profile', cod: '1234'});
});

test('после ошибки шлюза выбор определяет сервер при явном повторном запросе', async ({ page }) => {
  const requests = await mockAuth(page, (body, index) => {
    if (index === 1) return {httpStatus: 504, headers: {'retry-after': '1'}, body: {message: 'Gateway timeout'}};
    return body.delivery_channel === 'auto' ? choice : {st: true, type: 'telegram', retry_after: 30};
  });
  const form = await openForm(page, 390, 'recovery');
  await form.getByLabel('Телефон').fill(phone);
  const submit = form.getByRole('button', {name: 'Получить код'});
  await submit.click();
  await expect(form.locator('.resetCodeHint')).toHaveText(/Не удалось получить ответ сервера/);
  // Никакой отправки по таймеру или при возврате к номеру.
  await form.getByRole('button', {name: 'Запросить код ещё раз'}).click();
  await expect(form.getByRole('radio')).toHaveCount(0);
  expect(requests).toHaveLength(1);
  await submit.click();
  await form.getByRole('radio', {name: 'Telegram'}).click();
  expect(requests.map(r => r.delivery_channel)).toEqual(['auto', 'auto']);
  await submit.click();
  await expect(form.locator('.resetCodeHint')).toHaveText('Введите 4 цифры из Telegram');
  expect(requests.map(r => r.delivery_channel)).toEqual(['auto', 'auto', 'telegram']);
});

test('при отказе проверки и ограничении отправки форма сохраняет номер и соблюдает паузу', async ({ page }) => {
  const requests = await mockAuth(page, (_body, index) => index === 1
    ? {httpStatus: 403, body: {st: false, text: 'Вы не прошли капчу'}}
    : {httpStatus: 429, headers: {'retry-after': '5'}, body: {message: 'Too many requests'}});
  const form = await openForm(page, 390);
  const phoneInput = form.getByLabel('Телефон');
  const submit = form.getByRole('button', {name: 'Получить код'});
  await phoneInput.fill(phone);
  await submit.click();
  const alert = page.locator('.modalAlertMobile:visible');
  await expect(alert).toContainText('Вы не прошли капчу');
  await alert.getByRole('button').click();
  await expect(phoneInput).toBeVisible();
  await expect(form.locator('.resetCodeCell')).toHaveCount(0);
  await submit.click();
  await expect(alert).toContainText('Слишком много запросов');
  await alert.getByRole('button').click();
  await expect(form.getByRole('button', {name: /Повторить через/})).toBeDisabled();
  await phoneInput.press('Enter');
  await expect(form.getByRole('radio')).toHaveCount(0);
  expect(requests).toHaveLength(2);
});
