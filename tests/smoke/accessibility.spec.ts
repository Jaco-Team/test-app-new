import { expect, test } from '@playwright/test';
import axe from 'axe-core';

// Контраст измеряем на конечном состоянии карточек, после появления текста.
test.use({ reducedMotion: 'reduce' });

for (const path of [
  '/samara',
  '/samara/akcii',
  '/samara/contacts',
  '/samara/about',
  '/samara/cart',
]) {
  test('Доступность и адаптивность ' + path, async ({ page, baseURL }) => {
    test.setTimeout(120_000);
    const origin = new URL(baseURL!).origin;
    await page.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (
        url.origin === origin &&
        request.method() === 'GET' &&
        ['document', 'stylesheet', 'script', 'font'].includes(
          request.resourceType()
        )
      ) {
        return route.continue();
      }
      return route.abort();
    });
    await page.addInitScript(() => {
      localStorage.setItem(
        'setCity',
        JSON.stringify({ link: 'samara', name: 'Самара' })
      );
      localStorage.setItem('modalGoupVK', 'show');
      localStorage.setItem('setCookie', 'true');
    });
    await page.setViewportSize({ width: 320, height: 812 });
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await page.addScriptTag({ content: axe.source });
    for (const width of [320, 768, 1280]) {
      await test.step(width + ' px', async () => {
        await page.setViewportSize({ width, height: 812 });
        await expect(
          page.getByRole('button', {
            name: width <= 667 ? 'Открыть меню' : 'Войти в аккаунт',
          })
        ).toBeVisible();
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).not.toBeEmpty();
        if (path === '/samara') {
          await expect(
            page
              .getByRole('button', { name: /^Добавить .+ в корзину за .+ ₽$/ })
              .first()
          ).toBeVisible();
        }
        const failures = await page.evaluate(async () => {
          await document.fonts.ready;
          const { axe: checker } = window as Window & { axe?: typeof axe };
          if (!checker) throw new Error('В браузере не загрузился axe-core');
          const { violations } = await checker.run(document, {
            runOnly: {
              type: 'tag',
              values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
            },
          });
          return violations.map(({ id, nodes }) => ({
            id,
            count: nodes.length,
            first: nodes[0].target,
            reason: nodes[0].failureSummary,
          }));
        });
        expect.soft(failures).toEqual([]);
        expect
          .soft(await page.evaluate(() => document.documentElement.scrollWidth))
          .toBeLessThanOrEqual(width);
      });
    }
  });
}
