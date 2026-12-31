import { expect, test } from '@playwright/test';

type Calls = {
  ym: Array<{ counter: number; method: string; value?: string }>;
  umami: string[];
  pixel: string[][];
};

for (const city of [
  { link: 'samara', name: 'Самара', counter: 100325084, vk: 3621394 },
  { link: 'togliatti', name: 'Тольятти', counter: 100601350, vk: 3637103 },
]) {
  test(
    'события корзины и промокода, ' + city.name,
    async ({ page, baseURL }) => {
      if (!baseURL) throw new Error('Для теста требуется базовый адрес сайта');
      const origin = new URL(baseURL).origin;
      const actions: string[] = [];
      let checks = 0;
      await page.setViewportSize({ width: 1280, height: 900 });
      // Разрешаем только ресурсы сайта и чтение каталога. Пиксели, аналитика
      // и запись в API остаются в пределах теста.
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
        if (request.method() === 'POST') {
          const input = new URLSearchParams(request.postData() ?? '');
          const type = input.get('type');
          if (type === 'get_items_cat' || type === 'get_banners')
            return route.continue();
          if (type === 'save_user_actions')
            actions.push(input.get('event') ?? '');
          if (type === 'get_promo') {
            checks++;
            return route.fulfill({
              json: {
                st: true,
                status_promo: true,
                promo_action: 1,
                limits: {},
                promo_text: { true: 'Тестовая скидка 20%' },
                sale: { cat_sale: 3, type_price: 2, count_sale: 20 },
              },
            });
          }
          return route.fulfill({ json: { st: type === 'save_user_actions' } });
        }
        return route.abort();
      });
      await page.addInitScript(({ name, link }) => {
        localStorage.setItem('setCity', JSON.stringify({ link, name }));
        localStorage.setItem('setCookie', 'true');
        localStorage.setItem('modalGoupVK', 'show');
        const calls: Calls = { ym: [], umami: [], pixel: [] };
        Object.assign(window, { testCounters: calls });
        window.ym = (counter, method, value) =>
          calls.ym.push({
            counter,
            method,
            value: typeof value === 'string' ? value : undefined,
          });
        window.umami = {
          track: (event) => {
            calls.umami.push(event);
            return undefined;
          },
        };
        window.tgp = (method, id) => {
          calls.pixel.push([method, id]);
        };
      }, city);
      await page.goto(
        '/' + city.link + '?utm_source=test&phone=private#private',
        { waitUntil: 'domcontentloaded' }
      );
      const close = page.getByRole('button', {
        name: 'Закрыть праздничный график',
      });
      const add = page
        .getByRole('button', {
          name: /^Добавить Пепперони в корзину за [\d\s]+ ₽$/,
        })
        .first();
      await expect(add).toBeVisible();
      if (await close.isVisible()) await close.click();
      await add.click();
      await page.locator('[aria-label^="Корзина,"]').first().click();
      const code = page.locator('#coupon-token:visible');
      await code.click();
      await code.fill('DEMO20');
      await code.press('Enter');
      await expect(page.getByText('Тестовая скидка 20%')).toBeVisible();
      await code.blur();
      await page.getByRole('button', { name: 'Убрать промокод' }).click();
      await expect(code).toHaveValue('');
      await expect.poll(() => actions).toContain('remove_promo');
      expect(checks).toBe(1);
      expect(actions.filter((event) => event === 'check_promo')).toHaveLength(
        1
      );
      expect(actions.filter((event) => event === 'plus_item')).toHaveLength(1);
      expect(actions.filter((event) => event === 'open_card')).toHaveLength(1);
      const { calls, vk, adds } = await page.evaluate(() => ({
        calls: (window as Window & { testCounters?: Calls }).testCounters,
        vk: window._tmr?.filter((e) => e.goal === 'korzina'),
        adds: window.dataLayer?.filter(
          (e) => e && typeof e === 'object' && 'ecommerce' in e
        ),
      }));
      if (!calls) throw new Error('Не удалось установить перехватчики событий');
      expect(
        calls.ym.filter((e) => e.method === 'hit').map((e) => e.counter)
      ).toEqual([47085879, city.counter]);
      expect(JSON.stringify(calls)).not.toContain('private');
      for (const goal of ['add_to_cart', 'open_card']) {
        expect(
          calls.ym
            .filter((e) => e.method === 'reachGoal' && e.value === goal)
            .map((e) => e.counter)
        ).toEqual([47085879, city.counter]);
        expect(calls.umami.filter((name) => name === goal)).toHaveLength(1);
      }
      expect(calls.umami.filter((name) => name === 'product_add')).toHaveLength(
        1
      );
      const addId = process.env.NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID;
      const purchaseId = process.env.NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID;
      const sendAdd =
        addId &&
        /^[A-Za-z0-9_-]{1,128}$/.test(addId) &&
        addId !== purchaseId?.trim();
      expect(calls.pixel).toEqual([
        ['init', 'HbWMUPHc'],
        ...(sendAdd ? [['event', addId]] : []),
      ]);
      expect(vk).toMatchObject([{ id: city.vk }]);
      expect(adds).toMatchObject([
        {
          ecommerce: {
            currencyCode: 'RUB',
            add: { products: [expect.anything()] },
          },
        },
      ]);
    }
  );
}
