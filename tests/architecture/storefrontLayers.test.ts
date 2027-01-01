import { readdirSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

const levels = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const roots = ['site', 'pages', 'styles', 'storefront', 'stories'];

function* sources(directory: string): Generator<string> {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (
        !['node_modules', 'storybook-static', 'coverage'].includes(entry.name)
      )
        yield* sources(file);
    } else if (/\.(?:[cm]?[jt]sx?|s?css)$/.test(file)) {
      yield file;
    }
  }
}

function imports(file: string, text: string) {
  if (file.endsWith('css')) {
    const uses = /(?:@(?:use|forward|import)\s+|meta\.load-css\()['"]([^'"]+)/g;
    return Array.from(text.matchAll(uses), (match) => match[1]);
  }
  return ts
    .preProcessFile(text, true, true)
    .importedFiles.map((ref) => ref.fileName);
}

function violatesBoundary(file: string, name: string) {
  const [root, layer, slice] = file.split('/');
  const target = name.startsWith('.')
    ? path.join(path.dirname(file), name)
    : path.normalize(
        name.replace(/^@stories\//, 'stories/').replace(/^@\//, '')
      );
  const [destination, next, other] = target.split('/');
  // Общий перечень иконок нужен витрине. В Next он тянет в шапку даже SVG
  // из ещё не открытых диалогов заказов, оплаты и редактирования адреса.
  if (
    root !== 'stories' &&
    /^storefront\/shared\/ui\/Icons(?:\.tsx)?$/.test(target)
  )
    return true;
  if (
    root !== 'stories' &&
    /^(?:stories|@storybook|storybook|@jaco\/storybook)(?:\/|$)/.test(target)
  )
    return true;
  const privateEntry =
    /^storefront\/(?:entities\/cart\/|entities\/product\/(?:ui\/[^/]+\/)?model\/|features\/order-review\/(?:ui|model)\/)/.test(
      target
    );
  if (
    privateEntry &&
    !file.startsWith([destination, next, other, ''].join('/'))
  )
    return true;
  if (!['stories', 'storefront'].includes(root)) return false;
  if (destination === 'site' || destination === 'pages') return true;
  if (
    root === 'storefront' &&
    /(?:\.stories\.|fixture|mock|demo)/i.test(target)
  )
    return true;
  if (!['stories', 'storefront'].includes(destination)) return false;
  if (!levels.includes(layer) || !levels.includes(next)) return false;
  return (
    levels.indexOf(layer) > levels.indexOf(next) ||
    (layer === next && !['app', 'shared'].includes(layer) && slice !== other)
  );
}

test('обе сборки используют общие представления без обратных зависимостей', () => {
  const errors: string[] = [];
  for (const root of roots) {
    for (const file of sources(root)) {
      for (const name of imports(file, readFileSync(file, 'utf8'))) {
        if (violatesBoundary(file, name)) errors.push(file + ' → ' + name);
      }
    }
  }
  expect(errors).toEqual([]);
});

test('проверяем даже отдельную историю, импорты типов, ленивую загрузку и Sass', () => {
  const file = 'stories/widgets/mock/ui/View.stories.tsx';
  const names = imports(
    file,
    [
      "import type { Cart } from '@/site/entities/session';",
      "export { login } from '../../../../site/features/auth';",
      "const lazy = () => import('@stories/widgets/header/ui/Header');",
      "type Layout = import('@/storefront/pages/home').Layout;",
    ].join('\n')
  );
  expect(names).toHaveLength(4);
  for (const name of names) expect(violatesBoundary(file, name)).toBe(true);
  expect(violatesBoundary(file, '@/storefront/widgets/mock/ui/View')).toBe(
    false
  );
  const css = 'storefront/shared/styles/global.scss';
  const [source] = imports(
    css,
    " @include meta.load-css('../../../stories/shared/styles/demo');"
  );
  expect(violatesBoundary(css, source)).toBe(true);
  expect(violatesBoundary('site/app/SiteApp.tsx', '@stories/shared/lib')).toBe(
    true
  );
  expect(
    violatesBoundary('storefront/shared/ui/Button.tsx', 'storybook/test')
  ).toBe(true);
  expect(violatesBoundary(file, '@/storefront/entities/cart')).toBe(false);
  expect(
    violatesBoundary(file, '@/storefront/entities/cart/model/numbers')
  ).toBe(true);
  expect(
    violatesBoundary(file, '@/storefront/entities/product/model/types')
  ).toBe(true);
  expect(violatesBoundary(file, '@/storefront/shared/ui/Icons')).toBe(false);
  expect(
    violatesBoundary('site/app/SiteApp.tsx', '@/storefront/shared/ui/Icons')
  ).toBe(true);
  expect(
    violatesBoundary(
      'storefront/widgets/header/ui/HeaderView.tsx',
      '@/storefront/shared/ui/icons/header'
    )
  ).toBe(false);
});
