import { expect, test } from '@playwright/test';

const standalone = '/samara/only_pay_page';

test.beforeEach(async ({ context, baseURL }) => {
  // Не отправлять события настоящим счётчикам при проверке согласия.
  const origin = new URL(baseURL).origin;
  await context.route(/^https?:/, (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    return route.fulfill({ status: 200, contentType: 'text/plain', body: '' });
  });
});

test('черновик, возврат, отказ и изменение действующего выбора', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem('setCookie', 'true'));
  await page.goto(standalone);
  const banner = page.getByTestId('cookie-notice');
  const fromBanner = banner.getByRole('button', { name: 'Установки cookies' });
  const fromFooter = page.getByRole('button', { name: 'Настройки cookies', exact: true });
  const settings = page.getByRole('dialog', { name: 'Установки Cookies' });
  const analytics = settings.getByRole('switch', { name: 'Аналитические cookies' });
  const ads = settings.getByRole('switch', { name: 'Рекламные cookies' });
  const confirm = settings.getByRole('button', { name: 'Подтвердить' });
  const savedCookie = async () => (await context.cookies()).find((item) => item.name === 'jaco_cookie_choice');

  await expect(fromBanner).toBeVisible();
  await fromBanner.click();
  await expect(analytics).not.toBeChecked();
  await expect(ads).not.toBeChecked();
  await expect(settings.getByText('Запрещено', { exact: true })).toHaveCount(2);
  await expect(settings.getByText('Всегда разрешено')).toBeVisible();
  const disclosure = settings.getByRole('button', { name: /Аналитические cookies/ });
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await disclosure.click();
  await expect(settings.getByText(/какие страницы открывают/)).toBeVisible();
  await analytics.check();
  await expect(settings.getByText('Разрешено', { exact: true })).toBeVisible();
  const popupPromise = page.waitForEvent('popup');
  await settings.getByRole('link', { name: 'Политика cookies' }).click();
  const popup = await popupPromise;
  await popup.close();
  await expect(analytics).toBeChecked();
  expect(await savedCookie()).toBeUndefined();
  await settings.getByRole('button', { name: 'Назад к плашке cookies' }).click();
  await expect(fromBanner).toBeFocused();
  await fromBanner.click();
  await expect(analytics).not.toBeChecked();
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await confirm.click();
  await expect(banner).toHaveCount(0);
  const refusal = await savedCookie();
  expect(refusal?.value.split('~')[2]).toBe('00');

  await page.reload();
  await expect(fromFooter).toBeVisible();
  await fromFooter.click();
  await expect(analytics).not.toBeChecked();
  await ads.check();
  await page.keyboard.press('Escape');
  await expect(fromFooter).toBeFocused();
  expect((await savedCookie())?.value).toBe(refusal.value);
  await fromFooter.click();
  await expect(ads).not.toBeChecked();
  await ads.check();
  await confirm.click();
  await expect(fromFooter).toBeFocused();
  expect((await savedCookie())?.value.split('~')[2]).toBe('01');
  await fromFooter.click();
  await expect(ads).toBeChecked();
  await ads.uncheck();
  await confirm.click();
  await expect(fromFooter).toBeFocused();
  expect((await savedCookie())?.value.split('~')[2]).toBe('00');
});

test('категории, ссылки и подтверждение доступны на всех контрольных ширинах', async ({ page }) => {
  await page.goto(standalone);
  await page.getByRole('button', { name: 'Установки cookies' }).click();
  const settings = page.getByRole('dialog', { name: 'Установки Cookies' });
  const confirm = settings.getByRole('button', { name: 'Подтвердить' });
  const consentLink = settings.getByRole('link', { name: 'Согласие на обработку cookies' });
  for (const name of ['Необходимые cookies', 'Аналитические cookies', 'Рекламные cookies']) {
    await settings.getByRole('button', { name: new RegExp(name) }).click();
  }
  for (const [width, height] of [[320, 568], [667, 375], [668, 1024], [990, 668], [991, 640], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await consentLink.scrollIntoViewIfNeeded();
    await expect(confirm).toBeInViewport({ ratio: 1 });
    // Субпиксельное округление границы при смене размера даёт долю около 0.998.
    await expect(consentLink).toBeInViewport({ ratio: 0.99 });
    const link = await consentLink.boundingBox();
    const button = await confirm.boundingBox();
    expect(link.y + link.height).toBeLessThanOrEqual(button.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
