// Запускается через stdin в runner с --network none. Все ответы Laravel здесь — 503.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';

let calls = 0;
const unexpected: string[] = [];
const api = createServer((req, res) => {
  calls++;
  if (req.url === '/visit' || req.url === '/mode') unexpected.push(req.url);
  res.writeHead(503, { 'content-type': 'application/json' });
  res.end('{"st":false,"text":"temporarily unavailable"}');
}).listen(8080, '127.0.0.1');
const server = spawn(process.execPath, ['server.js'], { stdio: 'ignore' });
const get = (path: string) =>
  fetch('http://127.0.0.1:3000' + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(12_000),
  });

try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error('Сервер остановлен');
    if (
      await get('/api/health').then(
        (res) => res.ok,
        () => false
      )
    )
      break;
    await delay(200);
  }
  assert.equal((await get('/api/health')).status, 200);
  for (const [city, params] of [
    ['samara', { payment_return: '1', order_id: '10', point_id: '7' }],
    ['togliatti', { sbp_return: '1', order_id: '12', point_id: '2' }],
  ] as const) {
    const path = '/' + city + '/zakazy?' + new URLSearchParams(params);
    const res = await get(path);
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get('location'), null);
    assert.match(res.headers.get('cache-control') || '', /no-store/);
    const raw = (await res.text()).match(
      /<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
    );
    assert.ok(raw, path);
    const { query } = JSON.parse(raw[1]);
    for (const [key, value] of Object.entries({ city, ...params }))
      assert.equal(query[key], value, key);
  }
  for (const path of [
    '/samara/cart',
    '/samara/about',
    '/samara/sitemap',
    '/samara/menu/rolly',
    '/samara',
    '/samara/404',
  ]) {
    const res = await get(path);
    assert.equal(res.status, path.endsWith('/404') ? 404 : 500, path);
    assert.match(res.headers.get('cache-control') || '', /no-store/);
    await res.text();
  }
  assert.ok(calls > 0);
  assert.deepEqual(unexpected, []);
  console.log(
    'Возврат с оплаты и СБП при HTTP 503, кэш и изоляция прокси проверены'
  );
} finally {
  server.kill();
  api.close();
}
