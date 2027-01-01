import assert from 'node:assert/strict';
import test from 'node:test';

import {
  expandCartCatalog,
  validCompactCatalog,
} from '../../site/shared/api/cartCatalog.ts';
import { decodeResponse } from '../../site/shared/api/decodeResponse.ts';

const baseUrl = process.env.SITE_API_TEST_BASE_URL?.trim();
if (!baseUrl && (process.env.CI || process.env.REQUIRE_SITE_API === '1'))
  throw new Error(
    'Для проверки образа требуется SITE_API_TEST_BASE_URL тестового Laravel'
  );
if (baseUrl) {
  const url = new URL(baseUrl);
  assert.ok(
    ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      !/(^|\.)(jacochef|jacofood)\.ru\.?$/i.test(url.hostname),
    'Нужен адрес тестового API без учётных данных и параметров'
  );
}

test(
  'каталог бэкенда для Самары и Тольятти сохраняет контракт корзины',
  {
    skip:
      !baseUrl && 'Укажите SITE_API_TEST_BASE_URL для проверки запущенного API',
  },
  async () => {
    assert.ok(baseUrl);
    const catalogs: Record<
      string,
      { all_items: { id: unknown; price: unknown }[] }
    > = {};

    for (const city of ['samara', 'togliatti']) {
      const url: URL = new URL('home', `${baseUrl.replace(/\/+$/, '')}/`);
      const response: Response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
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
      assert.ok(
        catalog &&
          typeof catalog === 'object' &&
          'page' in catalog &&
          'cats' in catalog &&
          'all_items' in catalog
      );
      assert.ok(
        catalog.page && typeof catalog.page === 'object',
        `${city}: page`
      );
      assert.ok(Array.isArray(catalog.cats), `${city}: cats`);
      assert.ok(Array.isArray(catalog.all_items), `${city}: all_items`);
      assert.ok(catalog.all_items.length > 0, `${city}: пустой каталог`);
      assert.ok(
        'free_items' in catalog && Array.isArray(catalog.free_items),
        `${city}: free_items`
      );
      assert.ok(
        'need_dop' in catalog && catalog.need_dop != null,
        `${city}: need_dop`
      );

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

      assert.equal(
        decodeResponse(
          { type: 'get_page_info', page: 'menu', city_id: city },
          catalog
        ).kind,
        'success',
        city + ' — ответ каталога несовместим с клиентом'
      );
      for (const [module, type, page, mode] of [
        ['home', 'get_items_cat', ''],
        ['home', 'get_sitemap', ''],
        ['home', 'get_banners', ''],
        ['contacts', 'get_page_info', 'info', 'none'],
        ['contacts', 'get_page_info', 'about', 'compact'],
        ['home', 'get_page_info', 'menu', 'menu'],
      ] as const) {
        const params = {
          type,
          page,
          city_id: city,
          ...(mode && { catalog_mode: mode }),
        };
        const extra = await fetch(new URL(module, url), {
          method: 'POST',
          redirect: 'error',
          body: new URLSearchParams(params),
          signal: AbortSignal.timeout(15_000),
        });
        assert.equal(extra.status, 200);
        const data: unknown = await extra.json();
        assert.equal(
          decodeResponse(params, data).kind,
          'success',
          [city, module, type, page].join(' ')
        );
        if (!mode) continue;
        assert.ok(
          data && typeof data === 'object' && 'page' in data && data.page
        );
        for (const key of ['all_items', 'free_items', 'need_dop'])
          assert.ok(!(key in data), key);
        if (mode === 'none') {
          assert.ok(!('cart_catalog' in data));
          continue;
        }
        assert.ok(
          'cart_catalog' in data && validCompactCatalog(data.cart_catalog)
        );
        const expanded = expandCartCatalog(data.cart_catalog);
        const original = {
          all_items: catalog.all_items,
          free_items: catalog.free_items,
          need_dop: catalog.need_dop,
        };
        // Не полагаемся на порядок ключей объектов. В новой модели цена и лимит числовые.
        assert.deepEqual(
          expanded.all_items.map((row) => [
            Number(row.id),
            row.price,
            row.tags,
          ]),
          catalog.all_items.map((row) => [
            Number(row.id),
            Number(row.price),
            row.tags,
          ])
        );
        assert.deepEqual(
          expanded.free_items,
          catalog.free_items.map((rule) => ({
            ...rule,
            max_count: Number(rule.max_count),
          }))
        );
        assert.deepEqual(expanded.need_dop, catalog.need_dop);
        const fullSize = Buffer.byteLength(JSON.stringify(original));
        const shortSize = Buffer.byteLength(JSON.stringify(data.cart_catalog));
        console.log(city, mode, 'каталог, байт', fullSize, '→', shortSize);
        assert.ok(shortSize < fullSize, 'Компактный каталог больше исходного');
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
