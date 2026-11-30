import { expect, test } from '@playwright/test';

const payment = '/samara/only_pay_page?token=synthetic-checkout-token';
const trackerHost = /^(?:mc\.yandex\.(?:ru|com)|abt\.s3\.yandex\.net|vk\.com|top-fwz1\.mail\.ru|telegram\.org)$/;

test('переход на оплату и обратно изолирует пиксели и сохраняет платёжный iframe', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const trackerRequests = [];
  await context.addCookies([{
    name: 'jaco_cookie_choice',
    value: '1~' + Date.now() + '~11~0~0',
    url: origin,
  }]);
  await context.addInitScript(() => {
    window.testDocumentId = Math.random();
    localStorage.setItem('modalGoupVK', 'show');
  });
  await context.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'yookassa.ru' && url.pathname.endsWith('checkout-widget.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: `
        window.YooMoneyCheckoutWidget = class {
          on() {}
          destroy() {}
          render(id) {
            const frame = document.createElement('iframe');
            frame.title = 'Тестовая оплата';
            document.getElementById(id).appendChild(frame);
          }
        };
      ` });
    }
    if (url.pathname.startsWith('/_e/') || trackerHost.test(url.hostname)) {
      trackerRequests.push({ url: url.href, page: page.url() });
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    }
    if (url.origin === origin) return route.continue();
    return route.fulfill({ json: {} });
  });

  await page.goto('/samara/about');
  await expect.poll(() => trackerRequests.length).toBeGreaterThan(0);
  const publicDocument = await page.evaluate(() => window.testDocumentId);

  await page.evaluate(path => { void window.next.router.push(path); }, payment);
  await expect(page.locator('iframe[title="Тестовая оплата"]')).toBeVisible();
  expect(await page.evaluate(() => window.testDocumentId)).not.toBe(publicDocument);
  expect(trackerRequests.filter(req => req.page.includes('only_pay_page'))).toEqual([]);
  const paymentDocument = await page.evaluate(() => window.testDocumentId);

  await page.evaluate(() => { void window.next.router.push('/samara/about'); });
  await expect(page).toHaveURL(/\/samara\/about$/);
  await expect.poll(() => page.evaluate(() => window.testDocumentId)).not.toBe(paymentDocument);
});

test('OAuth callback передаёт код в авторизацию и после очистки URL остаётся без SDK', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const received = [];
  await context.addCookies([{ name: 'jaco_cookie_choice', value: '1~' + Date.now() + '~11~0~0', url: origin }]);
  await context.addInitScript(() => { window.testDocumentId = Math.random(); });
  await context.route(/^https?:/, route => {
    const request = route.request();
    const url = new URL(request.url());
    const data = new URLSearchParams(request.postData() || '');
    if (data.get('type') === 'checkAuthYandex') {
      received.push(data.get('code'));
      return route.fulfill({ json: { st: false, text: 'Тестовый ответ авторизации' } });
    }
    if (url.pathname.startsWith('/_e/') || trackerHost.test(url.hostname)) {
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    }
    if (url.origin === origin) return route.continue();
    return route.fulfill({ json: {} });
  });
  await page.goto('/samara/about');
  await expect(page.locator('script#jaco-telegram')).toBeAttached();
  const publicDocument = await page.evaluate(() => window.testDocumentId);
  await page.evaluate(() => { void window.next.router.push('/samara/about?code=synthetic-oauth-code'); });
  await expect.poll(() => received).toContain('synthetic-oauth-code');
  expect(await page.evaluate(() => window.testDocumentId)).not.toBe(publicDocument);
  await expect(page).toHaveURL(/\/samara\/about$/);
  await expect(page.locator('script#jaco-metrica, script#jaco-telegram, script#jaco-umami')).toHaveCount(0);
});
