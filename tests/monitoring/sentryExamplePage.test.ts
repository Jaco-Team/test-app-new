import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('pages/sentry-example-page.tsx', 'utf8');

it('тестовая страница Sentry закрыта в production', () => {
  const body = source.match(
    /export function getServerSideProps\(\) \{([\s\S]*?)\n\}/
  )?.[1];
  if (!body) throw new Error('Не найден getServerSideProps');
  const run = (env: string) =>
    new Function('process', body)({ env: { NODE_ENV: env } });

  expect(run('production')).toEqual({ notFound: true });
  expect(run('development')).toEqual({ props: {} });
});

it('строка с тестовой ошибкой не сдвинута: на неё ссылается проверка sourcemap', () => {
  expect(source.split('\n')[71]).toContain('myUndefinedFunction()');
});
