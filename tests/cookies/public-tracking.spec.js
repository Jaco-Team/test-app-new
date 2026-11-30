import { expect, test } from '@playwright/test';

const routePath = '/samara/about';
const isAnalytics = (url) =>
  ['mc.yandex.ru', 'mc.yandex.com', 'abt.s3.yandex.net'].includes(url.hostname) ||
  url.pathname.startsWith('/_e/');
const isAdvertising = (url) =>
  ['vk.com', 'top-fwz1.mail.ru', 'telegram.org'].includes(url.hostname);

test('первый просмотр, сохранённая реклама и её отзыв на публичной странице', async ({ context, page, baseURL }) => {
  const seen = [];
  const origin = new URL(baseURL).origin;
  await page.addInitScript(() => {
    localStorage.setItem('setCity', JSON.stringify({ name: 'Самара', link: 'samara' }));
    localStorage.setItem('modalGoupVK', 'show');
  });
  await context.route(/^https?:/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (isAnalytics(url) || isAdvertising(url)) {
      seen.push(url.href);
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    }
    if (url.origin === origin) return route.continue();
    // Прочие внешние сервисы, включая карты, не участвуют в этом тесте.
    return route.fulfill({ json: {} });
  });
  const pixels = () => seen.filter(href => new URL(href).hostname === 'vk.com' && new URL(href).pathname === '/rtrg');
  const mailViews = () => page.evaluate(() =>
    (window._tmr || []).filter(event => event.type === 'pageView').map(({ id, url }) => [id, url])
  );
  const expectAdvertising = async () => {
    await expect.poll(mailViews).toEqual([[3588691, routePath], [3621394, routePath]]);
    await expect.poll(() => pixels().length).toBe(1);
    expect(new URL(pixels()[0]).searchParams.get('metatag_url')).toBe(origin + routePath);
    expect(seen.some(href => new URL(href).hostname === 'top-fwz1.mail.ru')).toBe(true);
    expect(seen.some(href => isAnalytics(new URL(href)))).toBe(false);
    expect((await context.cookies()).some(cookie => cookie.name === 'vid' || cookie.name === 'sid')).toBe(false);
  };

  await page.goto(routePath + '?utm_source=first', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Установки cookies' }).click();
  const adToggle = page.getByRole('switch', { name: 'Рекламные cookies' });
  await adToggle.check();
  expect(seen).toEqual([]);
  await page.getByRole('button', { name: 'Подтвердить' }).click();
  await expectAdvertising();

  seen.length = 0;
  await page.reload({ waitUntil: 'load' });
  await expect(page.getByTestId('cookie-notice')).toHaveCount(0);
  await expectAdvertising();

  await page.getByRole('button', { name: 'Настройки cookies', exact: true }).click();
  await adToggle.uncheck();
  seen.length = 0;
  const revokeNavigation = page.waitForNavigation({ waitUntil: 'load' });
  await page.getByRole('button', { name: 'Подтвердить' }).click();
  await revokeNavigation;
  await expect(page.getByRole('button', { name: 'Настройки cookies', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Настройки cookies', exact: true }).click();
  await expect(adToggle).not.toBeChecked();
  expect(await mailViews()).toEqual([]);
  expect(seen).toEqual([]);
});

test('аналитический просмотр до выбора и при возвращении уходит один раз каждому получателю', async ({ page, context, baseURL, request }) => {
  const fixture = `http://127.0.0.1:${process.env.COOKIE_E2E_API_PORT || 3188}`;
  const visits = async () => (await (await request.get(fixture + '/first-visit')).json()).visits;
  const before = await visits();
  const origin = new URL(baseURL).origin;
  const seen = [];
  await context.route(/^https?:/, async (route) => {
    const url = new URL(route.request().url());
    if (isAnalytics(url) || isAdvertising(url)) {
      seen.push(url.href);
      let script = '';
      if (url.hostname === 'mc.yandex.ru') {
        script = 'window.__qaYm = []; window.ym = (...args) => window.__qaYm.push(args);';
      } else if (url.pathname === '/_e/script.js') {
        script = 'window.__qaUmami = []; window.umami = {track: value => window.__qaUmami.push(typeof value === "function" ? value({}) : value)};';
      }
      return route.fulfill({ contentType: 'application/javascript', body: script });
    }
    if (url.origin === origin) return route.continue();
    return route.fulfill({ json: {} });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Установки cookies' }).click();
  await page.getByRole('switch', { name: 'Аналитические cookies' }).check();
  expect(seen).toEqual([]);
  expect(await visits()).toBe(before);
  await page.getByRole('button', { name: 'Подтвердить' }).click();
  const checkView = async () => {
    await expect.poll(() => page.evaluate(() =>
      (window.__qaYm || []).filter(([, action]) => action === 'hit').map(([id, , path]) => [id, path])
    )).toEqual([[123456, '/']]);
    await expect.poll(() => page.evaluate(() =>
      (window.__qaUmami || []).map(event => event.url)
    )).toEqual(['/']);
    expect(seen.some(href => isAdvertising(new URL(href)))).toBe(false);
  };
  await checkView();
  await page.reload();
  await checkView();
  await expect(page.getByTestId('cookie-notice')).toHaveCount(0);
  await expect.poll(visits).toBe(before + 1);
});
