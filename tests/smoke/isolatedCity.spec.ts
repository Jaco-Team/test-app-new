import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('Первый визит и смена города без запросов к счётчикам', async ({
  page,
  baseURL,
  request,
}) => {
  test.setTimeout(120_000);
  const api = process.env.SITE_API_TEST_BASE_URL;
  if (!api || !baseURL)
    throw new Error('Для смены города требуется стенд с тестовым Laravel');
  const origin = new URL(baseURL).origin;
  const unexpected = new Set<string>();
  const catalogs = new Set<string>();
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (
      url.origin === origin &&
      req.method() === 'GET' &&
      !url.pathname.startsWith('/_e/')
    ) {
      if (url.pathname === '/_next/image') return route.abort();
      return route.continue();
    }
    if (
      req.resourceType() === 'image' &&
      (['topimg.jacofood.ru', 'mainimg.jacofood.ru'].includes(url.hostname) ||
        (url.hostname === 'storage.yandexcloud.net' &&
          /^\/site-(?:home-)?img\//.test(url.pathname)))
    )
      return route.abort();
    if (
      url.origin === 'http://localhost:8080' &&
      ['/home', '/contacts'].includes(url.pathname)
    ) {
      const headers = { 'Access-Control-Allow-Origin': origin };
      if (req.method() === 'OPTIONS') return route.fulfill({ headers });
      const fields = new URLSearchParams(req.postData() || '');
      const type = fields.get('type') || '';
      const city_id = fields.get('city_id') || '';
      if (
        req.method() === 'POST' &&
        ['get_page_info', 'get_items_cat', 'get_banners'].includes(type) &&
        ['samara', 'togliatti'].includes(city_id)
      ) {
        const name = fields.get('page') || '';
        const response = await request.post(
          new URL(url.pathname.slice(1), api.replace(/\/?$/, '/')).href,
          {
            form: { type, city_id, page: name },
            maxRedirects: 0,
          }
        );
        expect(response.status()).toBe(200);
        if (type === 'get_page_info' && name === 'menu') catalogs.add(city_id);
        return route.fulfill({ headers, json: await response.json() });
      }
    }
    unexpected.add(req.method() + ' ' + url.origin + url.pathname);
    await route.abort();
  });
  // Приглашение ВК не относится к сценарию выбора города и блокирует шапку.
  await page.addInitScript(() => localStorage.setItem('modalGoupVK', 'show'));
  page.setDefaultTimeout(15_000);
  const result = await page.goto('/?utm_source=first&utm_source=second#offer');
  expect(result?.status()).toBe(200);
  const link = page.getByRole('link', { name: /Самара/ });
  await expect(link).toHaveAttribute(
    'href',
    '/samara?utm_source=first&utm_source=second#offer'
  );
  await link.click();
  await expect(page).toHaveURL(
    origin + '/samara?utm_source=first&utm_source=second#offer',
    { timeout: 30_000 }
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('setCity') || 'null')?.link
      )
    )
    .toBe('samara');
  await page
    .getByRole('button', { name: 'Выбрать город, сейчас Самара' })
    .click();
  await page.getByRole('button', { name: 'Нет, выберу город' }).click();
  await page.getByRole('menuitemradio', { name: 'Тольятти' }).click();
  await expect(page).toHaveURL(/\/togliatti(?:[?#]|$)/, { timeout: 30_000 });
  await expect(
    page.getByRole('button', { name: 'Выбрать город, сейчас Тольятти' })
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('setCity') || 'null')?.link
      )
    )
    .toBe('togliatti');
  expect(catalogs.has('togliatti')).toBe(true);
  // После смены города могут ещё загружаться баннеры и категории.
  // Дожидаемся ответов Laravel до освобождения request и блокируем новые обращения.
  await page.context().route('**/*', (route) => route.abort());
  await page.unrouteAll({ behavior: 'wait' });
  expect([...unexpected]).toEqual([]);
});
