import { test, expect } from '@playwright/test';

// Эталонные снимки меню с фиксированными данными сравниваются в
// tests/sbp/responsive.browser.tsx. Здесь проверяем геометрию реальных страниц.
const viewports = [320, 375, 667, 668, 768, 800, 801, 990, 991, 1440].map(
  (width) => ({
    width,
    height: width <= 667 ? 812 : width <= 990 ? 1024 : 900,
    name:
      (width <= 667 ? 'mobile-' : width <= 990 ? 'tablet-' : 'desktop-') +
      width,
  })
);

const pages = [
  { name: 'home', path: '/togliatti' },
  { name: 'menu', path: '/togliatti/menu' },
  { name: 'cart', path: '/togliatti/cart' },
];

test.describe('Responsive smoke screenshots', () => {
  for (const viewport of viewports) {
    test(`captures pages at ${viewport.name}`, async ({
      page,
      baseURL,
    }, testInfo) => {
      test.setTimeout(120_000);
      const origin = new URL(baseURL!).origin;
      await page.route('**/*', (route) => {
        const req = route.request();
        const url = new URL(req.url());
        if (
          url.origin === origin &&
          req.method() === 'GET' &&
          ['document', 'stylesheet', 'script', 'font'].includes(
            req.resourceType()
          )
        )
          return route.continue();
        return route.abort();
      });
      await page.addInitScript(() => {
        localStorage.setItem('modalGoupVK', 'show');
        localStorage.setItem('setCookie', 'true');
        localStorage.setItem(
          'setCity',
          JSON.stringify({ link: 'togliatti', name: 'Тольятти' })
        );
      });
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });

      for (const pageTarget of pages) {
        const response = await page.goto(pageTarget.path, {
          waitUntil: 'domcontentloaded',
        });
        expect(response?.ok()).toBe(true);
        await expect(page).toHaveURL(new RegExp(pageTarget.path));
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const header = page.locator(
          viewport.width <= 667 ? '.headerMobile' : '.headerNew'
        );
        await expect(header).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth
            )
          )
          .toBeLessThanOrEqual(1);
        const box = await header.boundingBox();
        expect(box?.width).toBeCloseTo(viewport.width, 0);
        expect(box?.height).toBeGreaterThan(0);

        const fileName = `${viewport.name}-${pageTarget.name}.png`;
        const screenshotPath = testInfo.outputPath(fileName);
        await page.screenshot({
          path: screenshotPath,
          fullPage: true,
          animations: 'disabled',
        });
        await testInfo.attach(fileName, {
          path: screenshotPath,
          contentType: 'image/png',
        });
      }
    });
  }
});
