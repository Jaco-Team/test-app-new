import { expect, it } from 'vitest';
import { testApiUrl } from '../contracts/testApiUrl';

const local = 'http://127.0.0.1:8080';

it('допускает локальный стенд и отдельный адрес SSR в Docker', () => {
  expect(
    testApiUrl({
      SITE_API_TEST_BASE_URL: local,
      SITE_API_TEST_INTERNAL_URL: 'http://host.docker.internal:8080/',
    })
  ).toBe(local + '/');
  expect(testApiUrl({ SITE_API_TEST_BASE_URL: 'http://localhost:8080/' })).toBe(
    'http://localhost:8080/'
  );
});

it('сохраняет путь стенда без обязательного переопределения SSR', () => {
  expect(
    testApiUrl({ SITE_API_TEST_BASE_URL: 'https://test.example/api' })
  ).toBe('https://test.example/api/');
  expect(() => testApiUrl({ SITE_API_TEST_INTERNAL_URL: local })).toThrow(
    'SITE_API_TEST_BASE_URL'
  );
});

it.each([
  'https://jacofood.ru/',
  'https://api2.jacochef.ru/site/',
  'https://API.JACOFOOD.RU./',
  'http://user:password@localhost/',
  'https://test.example/?token=demo',
  'http://localhost:8080/#menu',
  'file:///tmp',
  'некорректный адрес',
])('отклоняет недопустимый адрес %s в обеих переменных стенда', (bad) => {
  for (const key of ['SITE_API_TEST_BASE_URL', 'SITE_API_TEST_INTERNAL_URL']) {
    expect(() =>
      testApiUrl({ SITE_API_TEST_BASE_URL: local, [key]: bad })
    ).toThrow(key);
  }
});
