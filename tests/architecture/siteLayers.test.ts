import { readdirSync, readFileSync, statSync } from 'node:fs';
import { posix as path } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

const layers = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];

function resolve(file: string, specifier: string) {
  if (!/^(\.|@\/|@stories\/)/.test(specifier)) return;
  const name = specifier.startsWith('.')
    ? path.join(path.dirname(file), specifier)
    : specifier.replace(/^@stories\//, 'stories/').replace(/^@\//, '');
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
    .map((suffix) => name + suffix)
    .find((candidate) =>
      statSync(candidate, { throwIfNoEntry: false })?.isFile()
    );
}

// Учитываем реэкспорты, типы и ленивые импорты, включая next/dynamic.
function imports(file: string) {
  const tree = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest
  );
  const files = new Set<string>();
  function visit(node: ts.Node) {
    const source =
      ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
              (ts.isIdentifier(node.expression) &&
                node.expression.text === 'require'))
          ? node.arguments[0]
          : undefined;
    if (source && ts.isStringLiteral(source)) {
      const target = resolve(file, source.text);
      if (target) files.add(target);
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return files;
}

test('код сайта соблюдает слои FSD и не зависит от демонстрационных данных', () => {
  const visited = new Set<string>();
  const errors: string[] = [];
  function scan(file: string) {
    if (visited.has(file) || !/\.tsx?$/.test(file)) return;
    visited.add(file);
    const [root, layer, slice] = file.split('/');
    for (const target of imports(file)) {
      const [toRoot, toLayer, toSlice] = target.split('/');
      const demo =
        toRoot === 'stories' &&
        /\/app\/|\.stories\.|fixture|mock|demo/i.test(target);
      const upward =
        layers.includes(layer) &&
        layers.includes(toLayer) &&
        layers.indexOf(layer) > layers.indexOf(toLayer);
      const crossSlice =
        root === 'site' &&
        toRoot === 'site' &&
        layer === toLayer &&
        slice !== toSlice &&
        layer !== 'shared' &&
        layer !== 'app';
      if (
        demo ||
        crossSlice ||
        (root !== 'pages' && (toRoot === 'pages' || upward))
      ) {
        errors.push(file + ' → ' + target);
      }
      scan(target);
    }
  }

  for (const root of ['pages', 'site']) {
    for (const entry of readdirSync(root, {
      recursive: true,
      encoding: 'utf8',
    })) {
      const file = path.join(root, entry);
      if (/\.[cm]?jsx?$/.test(file)) errors.push(file);
      if (
        root === 'site' &&
        /\.tsx?$/.test(file) &&
        !layers.includes(file.split('/')[1])
      ) {
        errors.push(file);
      }
      scan(file);
    }
  }
  for (const file of [
    'instrumentation.ts',
    'instrumentation-client.ts',
    'proxy.ts',
  ])
    scan(file);
  expect(errors).toEqual([]);
  // Прошедшие кампании доступны только как примеры в Storybook.
  for (const file of visited) {
    expect(file).not.toMatch(
      /\/(?:ModalPointClose|ModalSamaraEntranceWorks|PointCloseModal|SamaraEntranceWorksModal)\.tsx?$/i
    );
  }
});
