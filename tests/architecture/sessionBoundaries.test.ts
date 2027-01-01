import { readdirSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

const session = 'site/entities/session';
const publicEntries = new Set([
  '',
  'index',
  'types',
  'product',
  'pricing',
  'footer',
]);

function* sources(directory: string): Generator<string> {
  for (const file of readdirSync(directory, { withFileTypes: true })) {
    if (file.name.startsWith('.') || file.name === 'node_modules') continue;
    const name = path.join(directory, file.name);
    if (file.isDirectory()) yield* sources(name);
    else if (/\.[cm]?[jt]sx?$/.test(name)) yield name;
  }
}

function privateDependencies(file: string, text: string) {
  return ts
    .preProcessFile(text, true, true)
    .importedFiles.flatMap(({ fileName }) => {
      const target = fileName.startsWith('.')
        ? path.join(path.dirname(file), fileName)
        : path.normalize(fileName.replace(/^@\//, ''));
      if (!target.startsWith(session + '/')) return [];
      const entry = target
        .slice(session.length + 1)
        .replace(/\.[cm]?[jt]sx?$/, '');
      return publicEntries.has(entry) ? [] : [file + ' → ' + target];
    });
}

test('запрещены прямой импорт, реэкспорт, require и ленивое чтение модели', () => {
  const file = 'site/features/example.ts';
  expect(
    privateDependencies(
      file,
      `
    import type { CartState } from '../entities/session/model/cart';
    export * from '@/site/entities/session/model/cartStorage';
    require('@/site/entities/session/model/cartPayments');
    import('../entities/session/model/profile');
    import { useCartStore } from '@/site/entities/session';
    import type { Product } from '@/site/entities/session/types';
  `
    )
  ).toHaveLength(4);
});

test('потребители и тесты используют только публичные модули сессии', () => {
  const errors: string[] = [];
  for (const root of ['site', 'pages', 'stories', 'storefront', 'tests']) {
    for (const file of sources(root)) {
      if (file.startsWith(session + '/')) continue;
      errors.push(...privateDependencies(file, readFileSync(file, 'utf8')));
    }
  }
  expect(errors).toEqual([]);
});
