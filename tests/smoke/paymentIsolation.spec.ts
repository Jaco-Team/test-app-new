import { expect, test } from '@playwright/test';

for (const withToken of [false, true]) {
  test(
    'отдельная оплата без внешних счётчиков, ' +
      (withToken ? 'с виджетом' : 'без токена'),
    async ({ page, baseURL }) => {
      if (!baseURL) throw new Error('Для теста требуется базовый адрес сайта');
      const origin = new URL(baseURL).origin;
      const token = 'example-widget-token';
      const unexpected: string[] = [];
      let widgets = 0;
      await page.route('**/*', (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (
          request.method() === 'GET' &&
          url.origin === origin &&
          !url.pathname.startsWith('/_e/')
        ) {
          return route.continue();
        }
        if (
          url.href ===
          'https://yookassa.ru/checkout-widget/v1/checkout-widget.js'
        ) {
          widgets++;
          return route.fulfill({
            contentType: 'application/javascript',
            body: `window.YooMoneyCheckoutWidget = class {
            on() {}
            destroy() {}
            async render(id) { document.getElementById(id).textContent = 'Тестовый виджет'; }
          }`,
          });
        }
        // Внутреннюю диагностику виджета перехватываем, платёжный токен не должен в неё попасть.
        const body = request.postData() ?? '';
        if (
          request.method() === 'OPTIONS' ||
          (new URLSearchParams(body).get('type') === 'payment_event' &&
            !decodeURIComponent(body).includes(token))
        ) {
          return route.fulfill({
            headers: { 'Access-Control-Allow-Origin': origin },
            json: { st: true },
          });
        }
        unexpected.push(url.hostname + url.pathname);
        return route.abort();
      });
      await page.goto(
        '/samara/only_pay_page' + (withToken ? '?token=' + token : '')
      );
      if (withToken)
        await expect(page.getByText('Тестовый виджет')).toBeVisible();
      await expect(page.locator('meta[name=referrer]')).toHaveAttribute(
        'content',
        'no-referrer'
      );
      expect(widgets).toBe(Number(withToken));
      expect(unexpected).toEqual([]);
    }
  );
}
