import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getTargetResourceUrl,
  installGlobalSentryHandlers,
  isIgnoredInjectedScriptError,
  maybeReloadAfterChunkError,
  shouldCaptureChunkLoadSentry,
  shouldSkipIgnoredResourceLoadSentry,
} from '../../site/shared/monitoring/clientMonitoring';
import {
  ensureYMapsLoaded,
  resetYMapsLoaderForTests,
} from '../../site/shared/lib/yandexMapsLoader';

function createStorage() {
  const values = new Map();

  return {
    getItem: vi.fn((key) => values.get(key) ?? null),
    setItem: vi.fn((key, value) => values.set(key, String(value))),
  };
}

function createWindow(storage = createStorage(), pathname = '/samara') {
  const browser = {
    sessionStorage: storage,
    location: { pathname, reload: vi.fn() },
  };
  vi.stubGlobal('window', browser);
  vi.stubGlobal('sessionStorage', storage);
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get: () => window.sessionStorage,
  });

  return browser;
}

afterEach(() => {
  vi.useRealTimers();
  resetYMapsLoaderForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('восстановление после ошибки загрузки скрипта', () => {
  it('на сервере не пытается перезагрузить страницу', () => {
    vi.stubGlobal('window', undefined);

    expect(maybeReloadAfterChunkError()).toBe(false);
  });

  it('сохраняет причину ошибки до перезагрузки страницы', () => {
    const storage = createStorage();
    const browser = createWindow(storage);
    const context = {
      source: 'resource_error',
      resourceUrl: '/_next/static/a.js',
    };
    vi.spyOn(Date, 'now').mockReturnValue(123456);
    browser.location.reload.mockImplementation(() => {
      expect(JSON.parse(storage.getItem('jaco:chunk-reload:/samara'))).toEqual({
        ts: 123456,
        ...context,
      });
    });

    expect(maybeReloadAfterChunkError(context)).toBe(true);
    expect(browser.location.reload).toHaveBeenCalledOnce();
  });

  it('перезагружает каждый путь только один раз за сессию, включая новый документ', () => {
    const storage = createStorage();
    const firstDocument = createWindow(storage);

    expect(maybeReloadAfterChunkError()).toBe(true);
    expect(maybeReloadAfterChunkError()).toBe(false);
    expect(firstDocument.location.reload).toHaveBeenCalledOnce();

    const nextDocument = createWindow(storage);
    expect(maybeReloadAfterChunkError()).toBe(false);
    expect(nextDocument.location.reload).not.toHaveBeenCalled();

    nextDocument.location.pathname = '/togliatti';
    expect(maybeReloadAfterChunkError()).toBe(true);
    expect(maybeReloadAfterChunkError()).toBe(false);
    expect(nextDocument.location.reload).toHaveBeenCalledOnce();
  });

  it('сохраняет существующую отметку перезагрузки', () => {
    const storage = createStorage();
    storage.setItem('jaco:chunk-reload:/samara', 'previous-attempt');
    storage.setItem.mockClear();
    const browser = createWindow(storage);

    expect(maybeReloadAfterChunkError()).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(browser.location.reload).not.toHaveBeenCalled();
  });

  it.each([undefined, null])(
    'не перезагружает при отсутствии хранилища: %s',
    (storage) => {
      const browser = createWindow();
      Object.assign(browser, { sessionStorage: storage });

      expect(maybeReloadAfterChunkError()).toBe(false);
      expect(browser.location.reload).not.toHaveBeenCalled();
    }
  );

  it('не выбрасывает ошибку, если браузер запрещает доступ к sessionStorage', () => {
    const browser = createWindow();
    Object.defineProperty(browser, 'sessionStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError');
      },
    });

    expect(maybeReloadAfterChunkError()).toBe(false);
    expect(browser.location.reload).not.toHaveBeenCalled();
  });

  it.each([
    ['getItem', 'SecurityError'],
    ['setItem', 'QuotaExceededError'],
  ] as const)(
    'не перезагружает повторно при ошибке %s (%s)',
    (method, name) => {
      const storage = createStorage();
      storage[method].mockImplementation(() => {
        throw new DOMException('Storage unavailable', name);
      });
      const browser = createWindow(storage);

      expect(maybeReloadAfterChunkError()).toBe(false);
      expect(maybeReloadAfterChunkError()).toBe(false);
      expect(browser.location.reload).not.toHaveBeenCalled();
    }
  );

  it('не перезагружает без отметки, если причина ошибки не сериализуется', () => {
    const browser = createWindow();
    const context: Record<string, unknown> = {};
    context.self = context;

    expect(maybeReloadAfterChunkError(context)).toBe(false);
    expect(browser.location.reload).not.toHaveBeenCalled();
  });
});

function createInteractiveBrowser(pathname = '/samara') {
  const listeners = new Map();
  const storage = createStorage();
  const browser = {
    sessionStorage: storage,
    location: {
      origin: 'https://jacofood.ru',
      host: 'jacofood.ru',
      pathname,
      href: `https://jacofood.ru${pathname}`,
      reload: vi.fn(),
    },
    addEventListener: vi.fn((name, handler) => {
      listeners.set(name, handler);
    }),
    dispatchEvent: vi.fn(),
  };
  vi.stubGlobal('window', browser);
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('document', {
    referrer: '',
    readyState: 'complete',
    visibilityState: 'visible',
  });

  return { browser, listeners };
}

describe('фильтрация ресурсов и дедупликация ошибок мониторинга', () => {
  it('извлекает URL из SVGAnimatedString и не шлёт ошибки загрузки SVG <image> в Sentry', () => {
    const svgImageTarget = {
      tagName: 'image',
      href: {
        baseVal: '/images/jaco-winter-logo.svg',
        animVal: '/images/jaco-winter-logo.svg',
      },
    };

    expect(getTargetResourceUrl(svgImageTarget)).toBe(
      '/images/jaco-winter-logo.svg'
    );

    const { listeners } = createInteractiveBrowser('/togliatti');
    const Sentry = {
      addBreadcrumb: vi.fn(),
      captureException: vi.fn(),
      captureMessage: vi.fn(),
    };

    installGlobalSentryHandlers(Sentry);
    listeners.get('error')({ target: svgImageTarget });

    expect(Sentry.captureMessage).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('схлопывает пачку ChunkLoadError на одном маршруте в течение 15 секунд', () => {
    const { browser, listeners } = createInteractiveBrowser('/samara');
    const Sentry = {
      addBreadcrumb: vi.fn(),
      captureException: vi.fn(),
      captureMessage: vi.fn(),
    };
    let now = 100_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);

    installGlobalSentryHandlers(Sentry);
    const errorHandler = listeners.get('error');

    errorHandler({
      target: {
        tagName: 'SCRIPT',
        src: 'https://jacofood.ru/_next/static/chunks/a.js',
      },
    });
    errorHandler({
      target: {
        tagName: 'SCRIPT',
        src: 'https://jacofood.ru/_next/static/chunks/b.js',
      },
    });

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException.mock.calls[0][1]).toMatchObject({
      fingerprint: ['chunk-load-error', '/samara'],
    });

    now += 16_000;
    expect(shouldCaptureChunkLoadSentry('/samara')).toBe(true);

    browser.location.pathname = '/togliatti';
    expect(shouldCaptureChunkLoadSentry('/togliatti')).toBe(true);
    expect(shouldCaptureChunkLoadSentry('/togliatti')).toBe(false);
  });

  it('игнорирует сторонние счётчики и браузерные расширения, сохраняя критичные SDK', () => {
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        '',
        'chrome-extension://abcdef/content.js'
      )
    ).toBe(true);
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'mc.yandex.com',
        'https://mc.yandex.com/metrika/tag_turbo.js'
      )
    ).toBe(true);
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'sync.ymigms14as.ru',
        'https://sync.ymigms14as.ru/pixel.js'
      )
    ).toBe(true);
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'cdn.zmstat.com',
        'https://cdn.zmstat.com/tag.js'
      )
    ).toBe(true);

    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'yookassa.ru',
        'https://yookassa.ru/checkout-widget/v1/checkout-widget.js'
      )
    ).toBe(false);
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'api-maps.yandex.ru',
        'https://api-maps.yandex.ru/2.1/'
      )
    ).toBe(false);
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'smartcaptcha.cloud.yandex.ru',
        'https://smartcaptcha.cloud.yandex.ru/captcha.js'
      )
    ).toBe(false);
    expect(
      shouldSkipIgnoredResourceLoadSentry(
        'yastatic.net',
        'https://yastatic.net/s3/passport-sdk/autofill/v1/sdk-suggest-with-polyfills-latest.js'
      )
    ).toBe(false);
  });

  it('отфильтровывает runtime TypeError счётчика top-fwz1.mail.ru по downlink', () => {
    const mailRuEvent = {
      exception: {
        values: [
          {
            type: 'TypeError',
            value: "Cannot read properties of null (reading 'downlink')",
            stacktrace: {
              frames: [
                {
                  filename: 'app:///js/code.js',
                  abs_path: 'https://top-fwz1.mail.ru/js/code.js',
                },
              ],
            },
          },
        ],
      },
    };
    const appEvent = {
      exception: {
        values: [
          {
            type: 'TypeError',
            value: "Cannot read properties of null (reading 'downlink')",
            stacktrace: {
              frames: [{ filename: 'app:///_next/static/chunks/main.js' }],
            },
          },
        ],
      },
    };

    expect(isIgnoredInjectedScriptError(mailRuEvent)).toBe(true);
    expect(isIgnoredInjectedScriptError(appEvent)).toBe(false);
  });
});

describe('ленивая загрузка Яндекс Карт', () => {
  it.each(['error', 'timeout'])(
    'не создаёт тег до вызова, объединяет запросы и даёт повтор после %s',
    async (failure) => {
      const appended: {
        id: string;
        src: string;
        onerror(): void;
        onload(): void;
      }[] = [];
      const doc = {
        getElementById: vi.fn(
          (id) => appended.find((el) => el.id === id) || null
        ),
        createElement: vi.fn(() => ({
          id: '',
          async: false,
          src: '',
          remove() {},
        })),
        head: {
          appendChild: vi.fn((el) => {
            el.remove = () => {
              const idx = appended.indexOf(el);
              if (idx >= 0) appended.splice(idx, 1);
            };
            appended.push(el);
          }),
        },
      };
      const win: { __JACO_YMAPS_FAILED?: boolean } = {};
      vi.stubGlobal('window', win);
      vi.stubGlobal('document', doc);

      expect(appended).toHaveLength(0);

      vi.useFakeTimers();
      const first = ensureYMapsLoaded();
      const second = ensureYMapsLoaded();
      expect(first).toBe(second);
      expect(appended).toHaveLength(1);
      expect(appended[0].src).toContain('https://api-maps.yandex.ru/2.1/');

      const original = appended[0];
      if (failure === 'timeout') await vi.advanceTimersByTimeAsync(12000);
      else original.onerror();
      await expect(first).resolves.toBe(false);
      expect(win.__JACO_YMAPS_FAILED).toBe(true);

      const retry = ensureYMapsLoaded();
      expect(appended).toHaveLength(1);
      expect(appended[0]).not.toBe(original);
      appended[0].onload();
      await expect(retry).resolves.toBe(true);
      original.onerror();
      expect(win.__JACO_YMAPS_FAILED).toBe(false);
    }
  );
});
