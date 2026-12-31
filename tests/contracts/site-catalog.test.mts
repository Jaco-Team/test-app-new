import assert from 'node:assert/strict';
import test from 'node:test';

const baseUrl = process.env.SITE_API_TEST_BASE_URL;

test(
  'каталог бэкенда для Самары и Тольятти сохраняет контракт корзины',
  {
    skip:
      !baseUrl && 'Укажите SITE_API_TEST_BASE_URL для проверки запущенного API',
  },
  async () => {
    assert.ok(baseUrl);
    const catalogs: Record<string, { all_items: { id: unknown; price: unknown }[] }> = {};

    for (const city of ['samara', 'togliatti']) {
      const url: URL = new URL('home', `${baseUrl.replace(/\/+$/, '')}/`);
      const response: Response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          type: 'get_page_info',
          city_id: city,
          page: 'menu',
        }),
        signal: AbortSignal.timeout(15_000),
      });

      assert.equal(response.status, 200, `${city}: HTTP ${response.status}`);
      const catalog: unknown = await response.json();
      assert.ok(catalog && typeof catalog === 'object' && 'page' in catalog && 'cats' in catalog && 'all_items' in catalog);
      assert.ok(
        catalog.page && typeof catalog.page === 'object',
        `${city}: page`
      );
      assert.ok(Array.isArray(catalog.cats), `${city}: cats`);
      assert.ok(Array.isArray(catalog.all_items), `${city}: all_items`);
      assert.ok(catalog.all_items.length > 0, `${city}: пустой каталог`);
      assert.ok('free_items' in catalog && Array.isArray(catalog.free_items), `${city}: free_items`);
      assert.ok('need_dop' in catalog && catalog.need_dop != null, `${city}: need_dop`);

      for (const item of catalog.all_items) {
        assert.ok(
          Number.isInteger(Number(item.id)) && Number(item.id) > 0,
          `${city}: id`
        );
        assert.ok(
          Number.isFinite(Number(item.price)),
          `${city}: price для ${item.id}`
        );
      }

      catalogs[city] = { all_items: catalog.all_items };
    }

    const samaraIds = new Set(
      catalogs.samara.all_items.map((item) => Number(item.id))
    );
    const shared = catalogs.togliatti.all_items.filter((item) =>
      samaraIds.has(Number(item.id))
    );
    assert.ok(
      shared.length > 0,
      'Нет общих товаров для проверки переноса корзины'
    );
  }
);
