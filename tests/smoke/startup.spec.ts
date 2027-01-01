import {
  expandCartCatalog,
  validCompactCatalog,
} from '../../site/shared/api/cartCatalog';
import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

// Лабораторный профиль одного взаимодействия. В CI выводим время, но не
// сравниваем миллисекунды между машинами с разной нагрузкой.
function observeStartup() {
  const values = { lcp: 0, interaction: 0, cls: 0 };
  Object.assign(window, { startup: values });
  const eventOptions = { type: 'event', buffered: true, durationThreshold: 16 };
  let first = 0;
  let last = 0;
  let sum = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) values.lcp = entry.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if ('interactionId' in entry && entry.interactionId)
        values.interaction = Math.max(values.interaction, entry.duration);
    }
  }).observe(eventOptions);
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const shift = entry as PerformanceEntry & {
        hadRecentInput: boolean;
        value: number;
      };
      if (shift.hadRecentInput) continue;
      if (
        !sum ||
        shift.startTime - last >= 1000 ||
        shift.startTime - first >= 5000
      ) {
        first = shift.startTime;
        sum = 0;
      }
      last = shift.startTime;
      sum += shift.value;
      values.cls = Math.max(values.cls, sum);
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

for (const [width, city] of [
  [375, 'samara'],
  [768, 'togliatti'],
  [1440, 'samara'],
] as const) {
  test(`Холодный вход с корзиной, ${city}, ${width} px`, async ({
    page,
    baseURL,
  }, info) => {
    test.setTimeout(90_000);
    const origin = new URL(baseURL!).origin;
    const menu = await page.request.get('/' + city + '/menu');
    expect(menu.status()).toBe(200);
    const html = await menu.text();
    const raw = html.match(
      /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
    )?.[1];
    if (!raw) throw new Error('В HTML меню нет данных Next.js');
    const snapshot: unknown =
      JSON.parse(raw).props.pageProps.data1.cart_catalog;
    if (!validCompactCatalog(snapshot))
      throw new Error('В меню нет компактного каталога');
    const items = expandCartCatalog(snapshot).all_items;
    const product = items.find(
      (row) => Number(row.type) === 1 && Number(row.price) > 0
    );
    if (!product?.id || !product.price)
      throw new Error('В тестовом каталоге нет доступного блюда');
    // Карточки индексируются без гидратации, одного вхождения в JSON недостаточно.
    const markup = html
      .split('<script id="__NEXT_DATA__"')[0]
      .replace(/<script[\s\S]*?<\/script>/g, '');
    expect(items.some((row) => row.name && markup.includes(row.name))).toBe(
      true
    );
    const calls: string[] = [];
    // Один перехватчик действует до закрытия контекста, включая фоновые загрузки меню.
    await page.context().route('**/*', (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (
        url.origin === origin &&
        req.method() === 'GET' &&
        url.pathname !== '/_next/image'
      )
        return route.continue();
      if (req.method() === 'POST')
        calls.push(
          new URLSearchParams(req.postData() || '').get('type') || url.pathname
        );
      return route.abort();
    });
    await page.setViewportSize({ width, height: 900 });
    if (width === 375) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await page.addInitScript(observeStartup);
    await page.addInitScript(
      ({ city, id }) => {
        localStorage.setItem('modalGoupVK', 'show');
        localStorage.setItem('setCookie', 'true');
        localStorage.setItem('setCity', JSON.stringify({ link: city }));
        localStorage.setItem(
          'setCart',
          JSON.stringify({
            city: { link: city },
            updatedAt: Date.now(),
            // Старый и новый форматы одного блюда должны объединиться по текущей цене.
            items: [
              { id: String(id), count: '1' },
              { item_id: id, count: 1, one_price: 1 },
            ],
          })
        );
      },
      { city, id: product.id }
    );
    const response = await page.goto('/' + city + '/about');
    expect(response?.status()).toBe(200);
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('setCart') || '{}').items
        )
      )
      .toMatchObject([
        {
          item_id: product.id,
          count: 2,
          one_price: product.price,
          all_price: 2 * product.price,
        },
      ]);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const backup = await page.evaluate(
      () => window.__NEXT_DATA__.props.pageProps.data1
    );
    expect(backup.cart_catalog?.version).toBe(snapshot.version);
    expect(backup).not.toHaveProperty('all_items');
    expect(backup).not.toHaveProperty('free_items');
    if (width <= 667) {
      await page.getByRole('button', { name: 'Открыть меню' }).click();
      await expect(page.locator('.home-mobile-menu .count')).toHaveText('2');
    } else {
      const label = await page.locator('.basketCat').getAttribute('aria-label');
      expect(label?.replace(/\s/g, '')).toContain(
        'количество2,сумма' + 2 * product.price
      );
      await page.getByRole('button', { name: /Выбрать город, сейчас/ }).click();
      await expect(page.getByRole('dialog').first()).toBeVisible();
    }
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    const metrics = await page.evaluate(() => {
      const { startup } = window as Window &
        typeof globalThis & {
          startup: { lcp: number; interaction: number; cls: number };
        };
      return {
        ...startup,
        js: performance
          .getEntriesByType('resource')
          .filter(
            (row) =>
              row.name.includes('/_next/static/') && row.name.includes('.js')
          ).length,
      };
    });
    console.log({ width, city, calls, ...metrics });
    await info.attach('startup', {
      body: JSON.stringify(metrics),
      contentType: 'application/json',
    });
    expect(calls).not.toContain('get_items_cat');
    expect(calls).not.toContain('get_page_info');
  });
}
