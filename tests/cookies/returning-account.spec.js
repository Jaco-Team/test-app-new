import { expect, test } from '@playwright/test';

for (const choice of ['analytics', 'refused', 'pending']) {
  test(`подписанный пользователь при медленном ответе профиля, выбор ${choice}`, async ({ context, page, baseURL }) => {
    const origin = new URL(baseURL).origin;
    const now = Date.now();
    if (choice !== 'pending') {
      await context.addCookies([{
        name: 'jaco_cookie_choice', url: origin,
        value: choice === 'analytics' ? `1~${now}~10~0~${now}` : `1~${now}~00~${now}~${now}`,
      }]);
    }
    await page.addInitScript(() => {
      localStorage.setItem('token', 'qa-returning-account');
      localStorage.setItem('modalGoupVK', 'show');
      localStorage.setItem('setCity', JSON.stringify({ name: 'Самара', link: 'samara' }));
    });
    const user = { id: 901, name: 'Тест', login: '70000000000', mailing_consent: {
      enabled: true, revision: 3, document_version: 'qa-v1',
    } };
    const advertising = [];
    let release;
    const profileReady = new Promise(resolve => { release = resolve; });
    let waiting = false;
    await context.route(/^https?:/, async route => {
      const request = route.request();
      const url = new URL(request.url());
      const type = new URLSearchParams(request.postData() || '').get('type');
      if (type === 'check_token' || type === 'get_my_info') {
        waiting = true;
        await profileReady;
        return route.fulfill({ json: { st: true, user, streets: [] } });
      }
      if (url.pathname === '/_e/script.js') {
        return route.fulfill({ contentType: 'application/javascript', body:
          'window.qaViews = []; window.umami = { track: fn => window.qaViews.push(fn({})) };' });
      }
      if (['vk.com', 'top-fwz1.mail.ru', 'telegram.org'].includes(url.hostname)) advertising.push(url.href);
      if (url.origin === origin && !url.pathname.startsWith('/_e/')) return route.continue();
      return route.fulfill({ json: { st: true } });
    });
    const firstViews = () => page.evaluate(() => (window.qaViews || []).filter(event => !event.name));
    try {
      await page.goto('/samara/profile', { waitUntil: 'domcontentloaded' });
      await expect.poll(() => waiting).toBe(true);
      await expect(page.getByTestId('cookie-notice')).toHaveCount(choice === 'pending' ? 1 : 0);
      if (choice === 'analytics') {
        await expect.poll(firstViews).toEqual([expect.objectContaining({ url: '/samara/profile' })]);
        expect(JSON.stringify(await firstViews())).not.toContain('901');
      } else {
        expect(await firstViews()).toEqual([]);
      }
    } finally {
      release();
    }
    const subscription = page.getByRole('region', { name: 'Рекламные рассылки' }).getByRole('switch');
    await expect(subscription).toBeChecked();
    expect(advertising).toEqual([]);
    expect(await firstViews()).toHaveLength(choice === 'analytics' ? 1 : 0);
    await expect(page.getByTestId('cookie-notice')).toHaveCount(choice === 'pending' ? 1 : 0);
  });
}
