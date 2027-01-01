import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { isSiteSentryDsn, SENTRY_URL } from '../../config/sentryEndpoint.mts';
import { createSentryBuildOptions } from '../../config/sentryBuild.mts';
import {
  sanitizeSentryEvent,
  sanitizeSentryBreadcrumb,
  SENTRY_DATA_COLLECTION,
} from '../../site/shared/monitoring/sentryPrivacy';

const dsn = `https://${'a'.repeat(32)}@sentry.jacochef.ru/4`;
const release = `jacofood-web@${'b'.repeat(40)}`;
const env = {
  NEXT_PUBLIC_SENTRY_DSN: dsn,
  SENTRY_RELEASE: release,
  SENTRY_AUTH_TOKEN: 'synthetic-test-token',
  SENTRY_UPLOAD_SOURCEMAPS: 'true',
};
const invalidDsns = [
  '',
  `https://${'a'.repeat(32)}@o1.ingest.sentry.io/4`,
  dsn.replace('/4', '/3'),
  dsn.replace('sentry.jacochef.ru', 'sentry.jacochef.ru.evil.test'),
  dsn.replace('https:', 'http:'),
  dsn + '?token=secret',
  dsn + '#hash',
  dsn.replace('@', ':password@'),
  dsn.replace('jacochef.ru', 'jacochef.ru:8443'),
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('self-hosted Sentry сайта', () => {
  it('принимает только DSN нового проекта', () =>
    expect(isSiteSentryDsn(dsn)).toBe(true));
  it.each(invalidDsns)('отклоняет неподходящий DSN %s', (value) =>
    expect(isSiteSentryDsn(value)).toBe(false)
  );
  it('локальная сборка не создаёт releases и не загружает карты', () => {
    const options = createSentryBuildOptions({
      SENTRY_AUTH_TOKEN: 'old-cloud-token',
    });
    expect(options.sentryUrl).toBe(SENTRY_URL);
    expect(options.authToken).toBeUndefined();
    expect(options.telemetry).toBe(false);
    expect(options.sourcemaps.disable).toBe(true);
    expect(options.release.create).toBe(false);
    expect(options.release.finalize).toBe(false);
  });
  it('production upload привязан к собственному серверу, проекту и полному коммиту', () => {
    const options = createSentryBuildOptions(env);
    expect(options).toMatchObject({
      sentryUrl: SENTRY_URL,
      org: 'sentry',
      project: 'jacofood-web',
      authToken: 'synthetic-test-token',
      sourcemaps: { disable: false, deleteSourcemapsAfterUpload: true },
      release: {
        name: release,
        create: true,
        finalize: true,
        setCommits: false,
      },
    });
  });
  it('установленный SDK передаёт загрузчику self-hosted URL и отказ при ошибке', () => {
    const require = createRequire(import.meta.url);
    const { getBuildPluginOptions } = require(
      join(
        dirname(require.resolve('@sentry/nextjs')),
        'config/getBuildPluginOptions.js'
      )
    );
    const options = getBuildPluginOptions({
      sentryBuildOptions: createSentryBuildOptions(env),
      releaseName: release,
      distDirAbsPath: join(process.cwd(), '.next'),
      buildTool: 'after-production-compile-turbopack',
    });
    expect(options.url).toBe(SENTRY_URL);
    expect(options.authToken).toBe(env.SENTRY_AUTH_TOKEN);
    expect(options.org).toBe('sentry');
    expect(options.project).toBe('jacofood-web');
    expect(() =>
      options.errorHandler(new Error('Synthetic upload failure'))
    ).toThrow('Synthetic upload failure');
  });
  it('отключает нативный сдвиг debugIds в Turbopack, передавая инжекцию загрузчику Sentry', async () => {
    const require = createRequire(import.meta.url);
    const { constructTurbopackConfig } = require(
      join(
        dirname(require.resolve('@sentry/nextjs')),
        'config/turbopack/constructTurbopackConfig.js'
      )
    );
    const nextConfigModule = await import('../../next.config.mts');
    expect(nextConfigModule.default.turbopack?.debugIds).toBe(false);

    const turboConfig = constructTurbopackConfig({
      userNextConfig: { turbopack: { debugIds: false } },
      userSentryOptions: createSentryBuildOptions(env),
      routeManifest: undefined,
      nextJsVersion: '16.4.6',
      vercelCronsConfig: undefined,
      releaseName: release,
    });
    expect(turboConfig.debugIds).toBe(false);
  });
  it('отключает X-Powered-By и не выставляет wildcard CORS в next.config.mts (#165)', async () => {
    const nextConfigModule = await import('../../next.config.mts');
    const resolvedCfg = nextConfigModule.default;
    expect(resolvedCfg.poweredByHeader).toBe(false);
    const headerRules = (await resolvedCfg.headers?.()) ?? [];
    const flatHeaders = headerRules.flatMap((r) =>
      r.headers.map((h) => [h.key.toLowerCase(), h.value])
    );
    expect(
      flatHeaders.some(([k]) => k.startsWith('access-control-allow-'))
    ).toBe(false);
    expect(flatHeaders).toContainEqual([
      'cross-origin-opener-policy',
      'same-origin-allow-popups',
    ]);
  });
  it('ошибка загрузки карт останавливает production build', () => {
    const error = new Error('Synthetic upload failure');
    expect(() => createSentryBuildOptions(env).errorHandler?.(error)).toThrow(
      error
    );
  });
  it.each([
    ['SENTRY_AUTH_TOKEN', '', 'SENTRY_UPLOAD_TOKEN_REQUIRED'],
    ['SENTRY_RELEASE', 'main', 'SENTRY_COMMIT_RELEASE_REQUIRED'],
    ['NEXT_PUBLIC_SENTRY_DSN', invalidDsns[1], 'SENTRY_SITE_DSN_REQUIRED'],
  ])('production upload отказывается от неверного %s', (key, value, error) => {
    expect(() => createSentryBuildOptions({ ...env, [key]: value })).toThrow(
      error
    );
  });
});

describe('данные событий Sentry', () => {
  it('SDK не собирает пользователей, заголовки, cookie и содержимое запросов', () => {
    expect(SENTRY_DATA_COLLECTION).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    });
  });
  it('очищает чувствительные данные, сохраняя маршрут и технические метки', () => {
    const event = sanitizeSentryEvent({
      user: { email: 'private@example.test' },
      request: {
        url: 'https://jacofood.ru/togliatti?token=private#return',
        headers: { Authorization: 'private' },
        data: 'password=private',
        cookies: { token: 'private' },
        query_string: 'private',
      },
      tags: { runtime: 'browser' },
      contexts: {
        page: {
          url: '/profile?token=private',
          referrer: '/login?phone=private',
        },
      },
      extra: {
        pageUrl: '/cart?token=private',
        requestUrl: '/backend/auth?token=private',
        requestMeta: { hasToken: true },
      },
      breadcrumbs: [
        { category: 'console', message: 'private' },
        {
          category: 'fetch',
          data: {
            url: '/backend/auth?token=private',
            method: 'POST',
            body: 'private',
          },
        },
      ],
      spans: [
        {
          span_id: '1',
          trace_id: '2',
          start_timestamp: 1,
          status: 'ok',
          data: { 'http.url': '/backend/auth?token=private' },
        },
      ],
    });
    expect(JSON.stringify(event)).not.toContain('private');
    expect(event.request.url).toBe('https://jacofood.ru/togliatti');
    expect(event.tags.runtime).toBe('browser');
    expect(event.extra.requestMeta.hasToken).toBe(true);
    expect(event.breadcrumbs).toHaveLength(1);
    expect(event.spans[0].data['http.url']).toBe('/backend/auth');
  });
  it('не отправляет содержимое console breadcrumbs', () =>
    expect(
      sanitizeSentryBreadcrumb({ category: 'console', message: 'user input' })
    ).toBeNull());
  it('очищает исходные URL из расширенной диагностики ресурсов', () => {
    const event = sanitizeSentryEvent({
      extra: {
        rawResourceUrl: 'https://cdn.example.test/script.js?token=private',
        documentReferrer: 'https://jacofood.ru/?phone=private',
        elementBaseURI: 'https://jacofood.ru/samara?token=private#private',
      },
    });
    expect(JSON.stringify(event)).not.toContain('private');
  });
});

describe('публичный snapshot CI', () => {
  const helper = fileURLToPath(
    new URL(
      '../../.github/scripts/jaco-site/prepare-public-build.py',
      import.meta.url
    )
  );
  function validate(value: unknown) {
    const config = {
      NEXT_PUBLIC_SITE_API_BASE_URL: 'https://jacofood.ru/backend/',
      NEXT_PUBLIC_CAFE_REVIEW_API_URL:
        'https://jacofood.ru/backend/cafe_review',
      NEXT_PUBLIC_RECOMMENDATIONS_ENABLED: 'false',
      NEXT_PUBLIC_SBP_ENABLED: 'false',
      NEXT_PUBLIC_SENTRY_CUSTOM_MONITORING_ENABLED: 'true',
      NEXT_PUBLIC_SENTRY_DSN: value,
      NEXT_PUBLIC_VK_IMG: 'https://mainimg.jacofood.ru/',
      NEXT_PUBLIC_YANDEX_IMG: 'https://mainimg.jacofood.ru/',
      NEXT_PUBLIC_YANDEX_STORAGE: 'https://topimg.jacofood.ru/',
      NEXT_PUBLIC_YANDEX_TOKEN_FIREBASE: '',
      NEXT_PUBLIC_YANDEX_TOKEN_MAP: 'synthetic-map-key',
      NEXT_PUBLIC_YANDEX_TOKEN_SUGGEST: 'synthetic-suggest-key',
      NEXT_PUBLIC_SMARTCAPTCHA_SITE_KEY: 'synthetic-captcha-key',
    };
    const code =
      'import importlib.util,json,sys; s=importlib.util.spec_from_file_location("helper",sys.argv[1]); m=importlib.util.module_from_spec(s);s.loader.exec_module(m); m.validate_public_config(json.load(sys.stdin)); print("valid")';
    return execFileSync('python3', ['-B', '-c', code, helper], {
      input: JSON.stringify(config),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
  }
  it('разрешает DSN self-hosted проекта в существующей схеме OpenBao', () =>
    expect(validate(dsn)).toBe('valid'));
  it.each(invalidDsns.slice(1))('отклоняет чужой DSN %s', (value) =>
    expect(() => validate(value)).toThrow()
  );
});

describe('публичные адреса API для сборки', () => {
  it.each([
    undefined,
    '',
    'not-a-url',
    'ftp://localhost/',
    'http://user:pass@localhost/',
  ])(
    'отклоняет значение %s для каждого обязательного адреса',
    async (value) => {
      const { assertSiteEndpoints } =
        await import('../../config/siteEndpoints.mts');
      const config = {
        NEXT_PUBLIC_SITE_API_BASE_URL: 'http://localhost:8080/',
        NEXT_PUBLIC_CAFE_REVIEW_API_URL: 'http://localhost:8080/cafe_review',
      };
      expect(() => assertSiteEndpoints(config)).not.toThrow();
      for (const key of Object.keys(config)) {
        expect(() => assertSiteEndpoints({ ...config, [key]: value })).toThrow(
          key
        );
      }
    }
  );
});
