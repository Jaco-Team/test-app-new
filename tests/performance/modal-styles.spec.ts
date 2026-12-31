// PLAYWRIGHT_BASE_URL=http://localhost:3001 npx playwright test tests/performance
import { expect, test } from '@playwright/test';

for (const width of [375, 768, 1440]) {
  test(`Вход дожидается отложенных стилей на ширине ${width}`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(75_000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem('modalGoupVK', 'show');
      localStorage.setItem('setCookie', 'true');
      localStorage.setItem(
        'setCity',
        JSON.stringify({ name: 'Самара', link: 'samara' })
      );
    });
    const origin = new URL(baseURL!).origin;
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort()
    );
    await page.goto('/samara/about', { waitUntil: 'load' });
    await page.addLocatorHandler(
      page.getByRole('button', { name: 'Да, верно' }),
      (button) => button.click()
    );
    const form = page.locator(
      '.ContainerModalAuthMobile, .ContainerModalAuthPC'
    );
    let release!: () => void;
    const delayed = new Promise<void>((resolve) => {
      release = resolve;
    });
    let pending = false;
    await page.route('**/_next/static/**/*.css*', async (route) => {
      const response = await route.fetch();
      if ((await response.text()).includes('.modalAuthPC')) {
        pending = true;
        await delayed;
      }
      await route.fulfill({ response });
    });
    try {
      if (width <= 667) {
        await page.getByRole('button', { name: 'Открыть меню' }).click();
        await page.getByText('Аккаунт', { exact: true }).click();
      } else {
        await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
      }
      await expect.poll(() => pending).toBe(true);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      );
      await expect(form).toHaveCount(0);
    } finally {
      release();
    }
    await expect(form).toBeVisible();
    await expect(
      form.getByText('Войти без пароля', { exact: true })
    ).toBeVisible();
  });
}
