import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

const backend = process.env.LARAVEL_SITE_ROOT || '../laravel-api-site';

for (const name of ['site-responses.json', 'cart-quote-cases.json']) {
  test('Сайт и Laravel используют одинаковые данные в ' + name, async () => {
    const local = resolve(import.meta.dirname, name);
    const peer = resolve(backend, 'tests/Fixtures/Site', name);
    const [site, api] = await Promise.all([
      readFile(local, 'utf8'),
      readFile(peer, 'utf8'),
    ]);
    assert.deepEqual(
      JSON.parse(site),
      JSON.parse(api),
      'Расходятся ' + local + ' и ' + peer
    );
  });
}
