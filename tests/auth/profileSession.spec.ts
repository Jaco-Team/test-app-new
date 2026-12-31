import { expect, test, type Page } from '@playwright/test';

const user = { id: 11, login: '89990000001', name: 'Тест' };

async function prepare(
  page: Page,
  baseURL: string | undefined,
  width: number,
  expired: boolean
) {
  if (!baseURL) throw new Error('Для теста требуется базовый адрес сайта');
  const origin = new URL(baseURL).origin;
  const calls: string[] = [];
  await page.setViewportSize({ width, height: 844 });
  await page.context().grantPermissions(['local-network-access'], { origin });
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-session');
    localStorage.setItem(
      'setCity',
      JSON.stringify({ link: 'samara', name: 'Самара' })
    );
    localStorage.setItem('setCookie', 'true');
    localStorage.setItem('modalGoupVK', 'show');
  });
  await page.route('**/*', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
    };
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers });
    if (
      req.method() === 'GET' &&
      url.origin === origin &&
      !url.pathname.startsWith('/_e/')
    )
      return route.continue();
    if (req.method() !== 'POST') return route.abort();
    const type = new URLSearchParams(req.postData() ?? '').get('type') ?? '';
    calls.push(type);
    if (type === 'site_login') {
      return route.fulfill({
        headers,
        json: { st: true, token: 'new-session', name: user.name },
      });
    }
    if (type === 'confirm_paid_order') {
      return route.fulfill({
        headers,
        json: { st: true, status: 'confirmed' },
      });
    }
    if (type === 'check_token') {
      if (expired) return route.fulfill({ headers, json: { st: false } });
      if (calls.filter((value) => value === type).length === 1) {
        return route.fulfill({
          headers,
          contentType: 'text/html',
          body: '<html>Сервис недоступен</html>',
        });
      }
    }
    return route.fulfill({
      headers,
      json: { st: true, user, streets: [], order_list: [] },
    });
  });
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Да, верно' }),
    (button) => button.click()
  );
  return calls;
}

for (const width of [375, 768, 1280]) {
  for (const path of [
    '/samara/profile',
    '/samara/zakazy?sbp_return=1&point_id=4&order_id=78',
  ]) {
    test(
      'истёкшая сессия, ' + path + ', ширина ' + width,
      async ({ page, baseURL }) => {
        const calls = await prepare(page, baseURL, width, true);
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        const main = page.getByRole('main');
        await expect(main.getByRole('status')).toContainText(
          'Срок действия сеанса истёк'
        );
        await expect(main.locator('input, table')).toHaveCount(0);
        expect(
          await page.evaluate(() => localStorage.getItem('token'))
        ).toBeNull();
        expect(calls).not.toContain('get_my_info');
        await main.getByRole('button', { name: 'Войти', exact: true }).click();
        const form = page.locator(
          '.ContainerModalAuthMobile:visible, .ContainerModalAuthPC:visible'
        );
        await expect(form).toBeVisible();
        await expect(page).toHaveURL(path);
        if (path.includes('sbp_return')) {
          expect(calls).not.toContain('confirm_paid_order');
          const confirmation = page.waitForRequest(
            (req) =>
              new URLSearchParams(req.postData() ?? '').get('type') ===
              'confirm_paid_order'
          );
          await form.getByLabel('Телефон').fill(user.login);
          await form.getByLabel('Пароль', { exact: true }).fill('test123');
          await form.getByLabel('Пароль', { exact: true }).press('Enter');
          const body = new URLSearchParams(
            (await confirmation).postData() ?? ''
          );
          expect(Object.fromEntries(body)).toMatchObject({
            token: 'new-session',
            order_id: '78',
            point_id: '4',
          });
          await expect(page).toHaveURL('/samara/zakazy');
          expect(calls).not.toContain('create_order_pre');
        }
      }
    );
  }

  test(
    'повтор проверки и выход в соседней вкладке, ширина ' + width,
    async ({ page, baseURL }) => {
      const calls = await prepare(page, baseURL, width, false);
      await page.goto('/samara/profile', { waitUntil: 'domcontentloaded' });
      await page
        .getByRole('main')
        .getByRole('button', { name: 'Повторить' })
        .click();
      await expect
        .poll(() => calls.filter((type) => type === 'get_my_info').length)
        .toBe(1);
      await expect(
        page.getByRole('heading', { name: 'Личные данные' })
      ).toBeVisible();
      expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(
        'test-session'
      );
      const other = await page.context().newPage();
      await other.route('**/*', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<html></html>' })
      );
      await other.goto('/samara');
      await other.evaluate(() => {
        document.cookie = 'token=; max-age=0; path=/';
        localStorage.removeItem('token');
      });
      await expect(page).toHaveURL('/samara', { timeout: 25_000 });
      await other.close();
      expect(calls.filter((type) => type === 'get_my_info')).toHaveLength(1);
    }
  );
}
