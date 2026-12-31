import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

// Проверяем результат Vite, включая пути относительно собранных таблиц стилей.
const dir = join(process.argv[2] || 'stories/storybook-static', 'assets');
const files = await readdir(dir);
const chunks = files.filter(name => name.endsWith('.js'));
assert(chunks.length, 'В сборке Storybook нет JS');
for (const chunk of chunks) {
  const { size } = await stat(join(dir, chunk));
  assert(size <= 500_000, `Файл ${chunk} превышает 500 кБ (${size} байт)`);
}

const css = await Promise.all(files.filter(name => name.endsWith('.css'))
  .map(name => readFile(join(dir, name), 'utf8')));
for (const icon of ['subtract', 'add-horizontal', 'add-vertical']) {
  const relative = '../recommendations/' + icon + '.svg';
  assert(css.some(text => text.includes(relative)), 'В стилях отсутствует ' + relative);
  assert.match(await readFile(join(dir, relative), 'utf8'), /<svg\b/);
}
console.log('Проверено файлов JS —', chunks.length, 'и три SVG счётчика рекомендаций');
