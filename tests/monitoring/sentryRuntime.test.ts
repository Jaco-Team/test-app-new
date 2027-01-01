import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({
  init: vi.fn(),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => sdk);
const dsn = `https://${'a'.repeat(32)}@sentry.jacochef.ru/4`;
const runtimes: [string, () => Promise<unknown>][] = [
  ['browser', () => import('../../instrumentation-client')],
  ['nodejs', () => import('../../sentry.server.config')],
  ['edge', () => import('../../sentry.edge.config')],
];
beforeEach(() => {
  vi.resetModules();
  sdk.init.mockClear();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('SENTRY_DSN', '');
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe.each(runtimes)('SDK %s', (name, load) => {
  it.each(['stars', 'emoji'])(
    'удаляет токен %s из ошибки страницы, перехода и корневой транзакции',
    async (variant) => {
      await load();
      const options = sdk.init.mock.calls[0][0];
      const token = 'SYNTHETIC_TOKEN';
      const route = '/feedback/' + variant;
      const pathname = route + '/' + token;
      const href = 'https://jacofood.ru' + pathname + '?code=' + token;
      if (name === 'browser') {
        vi.stubGlobal('window', { location: { pathname, href } });
        vi.stubGlobal('document', { referrer: href });
        const { onRouterTransitionStart } =
          await import('../../instrumentation-client');
        onRouterTransitionStart(href, 'push');
        expect(sdk.captureRouterTransitionStart).toHaveBeenLastCalledWith(
          'https://jacofood.ru' + route,
          'push'
        );
      }

      const event = options.beforeSend(
        {
          message: 'Loading chunk 4 failed.',
          tags: { route: pathname, page_path: pathname },
          request: { url: href },
          transaction: 'GET ' + pathname,
          sdkProcessingMetadata: {
            dynamicSamplingContext: { transaction: href },
          },
          logentry: { message: 'GET ' + href, params: [pathname] },
          exception: { values: [{ value: 'Failed loading ' + href }] },
          breadcrumbs: [
            { category: 'navigation', data: { to: pathname, from: href } },
          ],
          spans: [{ description: 'GET ' + href, data: { url: href } }],
        },
        { originalException: new Error('Loading chunk 4 failed.') }
      );
      expect(event.tags).toMatchObject({ route, page_path: route });
      expect(event.transaction).toBe('GET ' + route);
      if (name === 'browser') {
        expect(event.contexts.page.path).toBe(route);
        expect(event.fingerprint).toEqual(['chunk-load-error', route]);
      }
      const transaction = options.beforeSendSpan({
        name: 'GET ' + pathname,
        attributes: { 'http.route': pathname, 'url.full': href },
        links: [{ attributes: { to: href } }],
      });
      expect(transaction.name).toBe('GET ' + route);
      expect(JSON.stringify({ event, transaction })).not.toContain(token);
    }
  );
  it('отправляет все ошибки и 10% трассировок в правильный проект', async () => {
    await load();
    const options = sdk.init.mock.calls[0][0];
    expect(options).toMatchObject({
      enabled: true,
      dsn,
      environment: 'production',
      sampleRate: 1,
      tracesSampleRate: 0.1,
      dataCollection: { httpBodies: [], userInfo: false },
    });
    expect(options.beforeSendLog({ message: 'sensitive log' })).toBeNull();
    expect(options).not.toHaveProperty('enableLogs');
    expect(options).not.toHaveProperty('sendDefaultPii');
    expect(options).not.toHaveProperty('beforeSendTransaction');
    const span = options.beforeSendSpan({
      name: 'GET /cart?token=private',
      attributes: { 'http.url': '/cart?token=private' },
    });
    expect(JSON.stringify(span)).not.toContain('private');
  });
  it('не отправляет события в прежний облачный Sentry', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_SENTRY_DSN',
      `https://${'a'.repeat(32)}@o1.ingest.sentry.io/4`
    );
    await load();
    expect(sdk.init.mock.calls[0][0].enabled).toBe(false);
  });
  it('позволяет отключить сбор явно', async () => {
    vi.stubEnv(
      name === 'browser' ? 'NEXT_PUBLIC_SENTRY_ENABLED' : 'SENTRY_ENABLED',
      'false'
    );
    await load();
    expect(sdk.init.mock.calls[0][0].enabled).toBe(false);
  });
});
