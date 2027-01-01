// После next build: node tests/performance/initial-assets.mts
// С учётом SSR: node tests/performance/initial-assets.mts http://localhost:3001
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

// Независимые лимиты gzip в КиБ. В HTML Next подключает также динамические
// блоки, которые отрисованы на сервере и не входят в базовый манифест.
const routes = [
  // Путь, JS манифеста, JS с SSR, CSS с учётом SSR.
  ['', 494, 645, 78],
  ['/cart', 493, 586, 76],
  ['/profile', 497, 508, 76],
  ['/akcii', 584, 589, 76],
  ['/about', 537, 544, 76],
  ['/contacts', 514, 519, 76],
] as const;
const deferred = ['.modalAuthPC', '.cartConfirmFormPC', '.profile-content'];
const origin = process.argv[2] ? new URL(process.argv[2]) : null;
if (origin) {
  assert(
    ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname),
    'Нужен локальный сервер'
  );
}
const pages: Record<string, string[]> = origin
  ? {}
  : JSON.parse(await readFile('.next/build-manifest.json', 'utf8')).pages;

async function request(path: string) {
  const response = await fetch(new URL(path, origin!), {
    redirect: 'error',
    signal: AbortSignal.timeout(45_000),
  });
  assert.equal(response.status, 200, path);
  return response;
}

async function initialFiles(suffix: string) {
  if (!origin)
    return new Set([...pages['/_app'], ...pages['/[city]' + suffix]]);
  const html = await (await request('/samara' + suffix)).text();
  const files = html.matchAll(
    /(?:src|href)="\/_next\/(static\/[^"?]+\.(?:css|js))(?:\?[^"]*)?"/g
  );
  return new Set(Array.from(files, (match) => match[1]));
}

async function measure(file: string) {
  const data = origin
    ? Buffer.from(await (await request('/_next/' + file)).arrayBuffer())
    : await readFile('.next/' + file);
  const css = file.endsWith('.css');
  if (css) {
    for (const selector of deferred) {
      assert(
        !data.includes(selector),
        `${selector} снова загружается на старте в ${file}`
      );
    }
  }
  return { css, bytes: gzipSync(data, { level: 6 }).length };
}

const cache = new Map<string, ReturnType<typeof measure>>();
for (const [suffix, manifestJs, htmlJs, cssLimit] of routes) {
  const path = '/samara' + suffix;
  const files = await initialFiles(suffix);
  let js = 0;
  let css = 0;
  for (const file of files) {
    if (!/\.(?:css|js)$/.test(file)) continue;
    if (!cache.has(file)) cache.set(file, measure(file));
    const asset = await cache.get(file)!;
    if (asset.css) css += asset.bytes;
    else js += asset.bytes;
  }
  assert(js && css, `${path} — нет файлов JS или CSS`);
  console.log(
    origin ? 'HTML' : 'manifest',
    path,
    Math.round(js / 1024),
    'КиБ JS,',
    Math.round(css / 1024),
    'КиБ CSS'
  );
  const jsLimit = origin ? htmlJs : manifestJs;
  assert(js <= jsLimit * 1024, `${path} — JS превысил ${jsLimit} КиБ`);
  assert(css <= cssLimit * 1024, `${path} — CSS превысил ${cssLimit} КиБ`);
}

// Помимо исключения из первого экрана проверяем наличие стилей в самой сборке.
if (!origin) {
  const dir = '.next/static/chunks/';
  const files = (await readdir(dir)).filter((file) => file.endsWith('.css'));
  const css = await Promise.all(
    files.map((file) => readFile(dir + file, 'utf8'))
  );
  for (const selector of deferred) {
    assert(
      css.some((chunk) => chunk.includes(selector)),
      `Сборка потеряла ${selector}`
    );
  }
}
