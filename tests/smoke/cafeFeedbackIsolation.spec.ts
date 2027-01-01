import { expect, test } from '@playwright/test';

// Запуск с включённым флагом только на локальном стенде. Запрос формы всегда перехвачен.
for (const variant of ['stars', 'emoji']) {
  for (const valid of [true, false]) {
    test(`QR ${variant}, ${valid ? 'ошибка API' : 'ошибка ссылки'} без счётчиков`, async ({
      page,
      baseURL,
    }) => {
      if (!baseURL) throw new Error('Для теста требуется базовый адрес сайта');
      const { origin, hostname } = new URL(baseURL);
      test.skip(
        !['localhost', '127.0.0.1'].includes(hostname),
        'Только локальный стенд'
      );
      const token = valid ? 'syntheticqrtest' : 'invalid-test-link';
      const path = `/feedback/${variant}/${token}`;
      const unexpected: string[] = [];
      let forms = 0;
      await page.route('**/*', (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.pathname === '/cafe_review') {
          if (
            request.method() === 'POST' &&
            request.postData()?.includes('get_form')
          ) {
            forms++;
          } else if (request.method() !== 'OPTIONS') {
            unexpected.push('Запись через API отзывов');
          }
          return route.fulfill({
            status: 503,
            headers: { 'Access-Control-Allow-Origin': origin },
            json: { st: false },
          });
        }
        if (
          request.method() === 'GET' &&
          url.origin === origin &&
          (url.pathname === path ||
            url.pathname.startsWith('/_next/static/') ||
            request.resourceType() === 'image' ||
            request.resourceType() === 'font')
        ) {
          if (request.headers().referer?.includes(token))
            unexpected.push('Referer');
          return route.continue();
        }
        unexpected.push(url.hostname + url.pathname);
        return route.abort();
      });

      const response = await page.goto(path);
      const enabled = process.env.CAFE_FEEDBACK_PAGE_ENABLED === 'true';
      expect(response?.status()).toBe(valid && enabled ? 200 : 404);
      expect(response?.headers()['referrer-policy']).toBe('no-referrer');
      if (valid && enabled) {
        await expect(page.getByText('Не удалось открыть форму')).toBeVisible();
        expect(forms).toBe(1);
      } else {
        expect(forms).toBe(0);
      }
      expect(unexpected).toEqual([]);
    });
  }
}
