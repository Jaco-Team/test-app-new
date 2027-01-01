import {
  assert,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch as doesProxyMatch } from 'next/experimental/testing/server';
import { config, proxy } from '../../proxy';

vi.mock('../../site/shared/api/serverRecommendationMode', () => ({
  readServerRecommendationMode: vi.fn(),
}));
import { readServerRecommendationMode } from '../../site/shared/api/serverRecommendationMode';

const fetchMock = vi.fn();

function pageRequest(path: string) {
  return new NextRequest(`https://jacofood.ru${path}`, {
    headers: {
      host: 'jacofood.ru',
      'x-forwarded-proto': 'https',
      accept: 'text/html',
      'sec-fetch-dest': 'document',
      'sec-fetch-mode': 'navigate',
    },
  });
}

beforeEach(() => {
  vi.mocked(readServerRecommendationMode).mockReset().mockResolvedValue(null);
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubEnv('TRACKING_API_TOKEN', 'synthetic');
  vi.stubEnv('TRACKING_API_ENDPOINT', 'http://localhost:8080/visit');
  vi.stubEnv('NEXT_PUBLIC_SITE_ISOLATED', 'false');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('аналитика первого перехода', () => {
  it.each(['stars', 'emoji'])(
    'не открывает сессию аналитики по ссылке на отзыв %s',
    async (variant) => {
      const response = await proxy(
        pageRequest(
          `/feedback/${variant}/private?token=private&utm_source=private`
        )
      );
      expect(response.headers.get('referrer-policy')).toBe('no-referrer');
      expect(response.cookies.get('sid_lp')).toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );
  it.each([
    [
      '/samara/zakazy?token=private&utm_source=vk',
      '/samara/zakazy?utm_source=vk',
    ],
  ])('очищает адрес %s в cookie и данных визита', async (path, expected) => {
    const request = pageRequest(path);
    request.headers.set(
      'referer',
      'https://jacofood.ru/feedback/emoji/private?code=private'
    );
    const response = await proxy(request);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({
      landing_path: expected,
      referrer: 'https://jacofood.ru/feedback/emoji',
    });
    expect(response.cookies.get('sid_lp')?.value).toBe(expected);
    expect(JSON.stringify(body)).not.toContain('private');
    if (expected.includes('utm_source')) expect(body.utm.utm_source).toBe('vk');
  });
});

describe('эксперимент с рекомендациями', () => {
  it.each([
    ['00000031', 'control'],
    ['00000032', 'treatment'],
  ])(
    'закрепляет посетителя %s в группе %s и сохраняет её в визите',
    async (prefix, variant) => {
      vi.stubEnv('NEXT_PUBLIC_RECOMMENDATIONS_ENABLED', 'true');
      vi.stubEnv('SITE_RECOMMENDATIONS_EXPERIMENT', 'recommendations_v1');
      const request = pageRequest(
        '/samara?utm_source=vk&jaco_rec_experiment=spoofed'
      );
      request.cookies.set('vid', prefix + '-1111-4222-8333-944455556666');
      const tag = 'recommendations_v1.' + variant;
      const response = await proxy(request);
      expect(response.cookies.get('jaco_rec_experiment')?.value).toBe(tag);
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).utm).toEqual({
        utm_source: 'vk',
        jaco_rec_experiment: tag,
      });
      request.cookies.set('jaco_rec_experiment', tag);
      const repeated = await proxy(request);
      expect(repeated.cookies.get('jaco_rec_experiment')).toBeUndefined();
      expect(
        JSON.parse(fetchMock.mock.calls[1][1].body).utm.jaco_rec_experiment
      ).toBe(tag);
    }
  );

  it.each([
    ['true', ''],
    ['false', 'recommendations_v1'],
  ])(
    'снимает экспериментальную метку после отключения (%s, %s)',
    async (feature, experiment) => {
      vi.stubEnv('NEXT_PUBLIC_RECOMMENDATIONS_ENABLED', feature);
      vi.stubEnv('SITE_RECOMMENDATIONS_EXPERIMENT', experiment);
      const request = pageRequest('/samara');
      request.cookies.set('jaco_rec_experiment', 'recommendations_v1.control');
      const response = await proxy(request);
      expect(response.cookies.get('jaco_rec_experiment')?.value).toBe('');
      expect(
        JSON.parse(fetchMock.mock.calls[0][1].body).utm
      ).not.toHaveProperty('jaco_rec_experiment');
    }
  );
});

describe('режим, сохранённый в Шефе', () => {
  it.each([
    ['off', 'experiment', 'recommendations_v1.treatment', null, true],
    ['always', 'experiment', 'recommendations_v1.treatment', null, true],
    ['experiment', 'always', null, 'recommendations_v1.treatment', true],
    [
      'experiment',
      undefined,
      'recommendations_v1.treatment',
      'recommendations_v1.treatment',
      true,
    ],
    [
      'experiment',
      'experiment',
      'recommendations_v1.treatment',
      'recommendations_v1.treatment',
      false,
    ],
    ['always', 'off', null, null, false],
  ] as const)('%s после %s', async (mode, oldMode, oldTag, nextTag, rotate) => {
    vi.stubEnv('NEXT_PUBLIC_RECOMMENDATIONS_ENABLED', 'false');
    vi.mocked(readServerRecommendationMode).mockResolvedValue(mode);
    const req = pageRequest('/samara');
    const sid = '44000000-abcd-4abc-9876-000000000001';
    req.cookies.set('vid', '00000032-0000-4000-8000-000000000001');
    req.cookies.set('sid', sid);
    req.cookies.set('sid_ts', String(Date.now()));
    if (oldTag) req.cookies.set('jaco_rec_experiment', oldTag);
    if (oldMode) req.cookies.set('jaco_rec_mode', oldMode);
    const response = await proxy(req);
    const newSid = response.cookies.get('sid')?.value;
    assert.isDefined(newSid);
    if (mode !== oldMode)
      expect(response.cookies.get('jaco_rec_mode')?.value).toBe(mode);
    if (rotate) {
      expect(newSid).not.toBe(sid);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(payload.sid).toBe(newSid);
      expect(payload.utm.jaco_rec_experiment ?? null).toBe(nextTag);
    } else {
      expect(newSid).toBe(sid);
      expect(fetchMock).not.toHaveBeenCalled();
    }
    if (oldTag && !nextTag)
      expect(response.cookies.get('jaco_rec_experiment')?.value).toBe('');
  });

  it.each([
    [null, true],
    ['prefetch', false],
  ])(
    'не выставляет wildcard CORS при запросе данных; только навигация продлевает действующий sid (%s)',
    async (purpose, touchSession) => {
      const req = new NextRequest('https://jacofood.ru/samara', {
        headers: {
          accept: 'application/json',
          ...(purpose ? { purpose } : {}),
        },
      });
      req.cookies.set('sid', '44000000-abcd-4abc-9876-000000000001');
      req.cookies.set('sid_ts', String(Date.now() - 30000));
      const response = await proxy(req);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(
        response.headers.get('Access-Control-Allow-Credentials')
      ).toBeNull();
      expect(response.headers.get('Access-Control-Allow-Methods')).toBeNull();
      expect(response.headers.get('Access-Control-Allow-Headers')).toBeNull();
      expect(response.cookies.has('sid_ts')).toBe(touchSession);
      expect(response.cookies.has('jaco_rec_mode')).toBe(false);
      expect(readServerRecommendationMode).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it('не обновляет назначение и sid при prefetch', async () => {
    const req = new NextRequest('https://jacofood.ru/samara', {
      headers: { accept: 'application/json' },
    });
    const response = await proxy(req);
    expect(response.cookies.getAll()).toEqual([]);
    expect(readServerRecommendationMode).not.toHaveBeenCalled();
  });
});

describe('статические файлы и служебные маршруты', () => {
  it.each([
    '/Favikon.png',
    '/Favicon_city.png',
    '/Jaco-Logo-PC.png',
    '/account-icon-240x240.png',
    '/icon-512.png',
    '/Jaco-Logo-120%201.svg',
    '/about/%D1%86%D0%B2%D0%B5%D1%82%D0%BD%D0%BE%D0%B9.jpg',
    '/cafe-feedback/jaco-wordmark.svg',
    '/cleaning/pdfjs/pdf.worker.min.mjs',
    '/manifest.webmanifest',
    '/favicon.ico',
    '/robots.txt',
    '/sitemap.xml',
    '/_next/static/chunk.js',
    '/_next/image?url=%2FFavikon.png&w=640&q=75',
    '/api/health',
    '/api/cleaning/kuybysheva-113/guest-toilet',
  ])('не запускает Proxy для %s', (url) => {
    expect(doesProxyMatch({ config, nextConfig: {}, url })).toBe(false);
  });

  it.each([
    '/Favikon.png',
    '/cleaning/pdfjs/pdf.worker.min.mjs',
    '/manifest.webmanifest',
    '/api/health',
    '/api/cleaning/kuybysheva-113/guest-toilet',
  ])(
    'не перенаправляет внутренний запрос %s и не создаёт сессию',
    async (path) => {
      // Оптимизатор Next.js запрашивает локальную картинку без исходных HTTP-заголовков.
      // В Docker адрес сервера — 0.0.0.0; такой запрос не должен превращаться в HTTPS-редирект.
      const request = new NextRequest(`http://0.0.0.0:3000${path}`);
      const response = await proxy(request);

      expect(response.status).toBe(200);
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.headers.has('location')).toBe(false);
      expect(response.cookies.getAll()).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );
});

describe('страницы городов и уборки', () => {
  it.each([
    '/',
    '/samara',
    '/togliatti',
    '/samara/menu/firmennye-rolly',
    '/togliatti/menu/rolly',
    '/cleaning/kuybysheva-113/guest-toilet',
  ])('сохраняет обработку страницы %s и учёт визита', async (path) => {
    expect(doesProxyMatch({ config, nextConfig: {}, url: path })).toBe(true);

    const response = await proxy(pageRequest(path));

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.headers.has('location')).toBe(false);
    expect(response.cookies.get('vid')?.value).toBeTruthy();
    expect(response.cookies.get('sid')?.value).toBeTruthy();
    // vid/sid читает фронт: заказ и distinct id Umami (utils/umami.js).
    expect(response.cookies.get('vid')?.httpOnly).toBe(false);
    expect(response.cookies.get('sid')?.httpOnly).toBe(false);
    expect(response.cookies.get('sid_ts')?.httpOnly).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.landing_path).toBe(path);
  });

  it('переиздаёт прежний vid для JS, сохраняя UUID и ограничения cookie', async () => {
    const vid = '6f1c2b3a-1111-4222-8333-944455556666';
    const request = pageRequest('/samara');
    request.cookies.set('vid', vid);

    const response = await proxy(request);

    expect(response.cookies.get('vid')).toMatchObject({
      value: vid,
      httpOnly: false,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
    expect(response.cookies.get('sid_ts')?.httpOnly).toBe(true);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.vid).toBe(vid);
  });

  it('оставляет старые category и UTM-параметры', async () => {
    const response = await proxy(
      pageRequest('/samara?category=firmennye-rolly&utm_source=vk')
    );

    expect(response.headers.has('location')).toBe(false);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.landing_path).toBe(
      '/samara?category=firmennye-rolly&utm_source=vk'
    );
    expect(payload.source).toBe('vk');
  });

  it('продолжает очищать регистр и мусор в URL страницы', async () => {
    expect(
      doesProxyMatch({ config, nextConfig: {}, url: '/SAMARA/MENU/ROLLY...' })
    ).toBe(true);
    const response = await proxy(
      pageRequest(
        '/SAMARA/MENU/ROLLY...?text=trash&category=rolly&utm_source=vk'
      )
    );

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(
      'https://jacofood.ru/samara/menu/rolly?category=rolly&utm_source=vk'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('по-прежнему перенаправляет HTTP-страницу на HTTPS', async () => {
    const request = new NextRequest('http://jacofood.ru/togliatti/menu/rolly', {
      headers: { host: 'jacofood.ru', 'x-forwarded-proto': 'http' },
    });
    const response = await proxy(request);

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(
      'https://jacofood.ru/togliatti/menu/rolly'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('политика заголовков безопасности (#165)', () => {
  it('не возвращает Access-Control-Allow-* в ответах proxy для страниц и внутренних маршрутов', async () => {
    for (const req of [
      pageRequest('/'),
      pageRequest('/samara'),
      pageRequest('/togliatti/menu/rolly'),
      new NextRequest('http://0.0.0.0:3000/api/health'),
    ]) {
      const res = await proxy(req);
      expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(res.headers.get('Access-Control-Allow-Credentials')).toBeNull();
      expect(res.headers.get('Access-Control-Allow-Methods')).toBeNull();
      expect(res.headers.get('Access-Control-Allow-Headers')).toBeNull();
    }
  });

  it('убирает установку wildcard CORS из всех SSR-страниц и next.config.mts', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const rootDir = path.resolve(import.meta.dirname, '../..');
    const nextConfigSrc = fs.readFileSync(
      path.join(rootDir, 'next.config.mts'),
      'utf8'
    );
    expect(nextConfigSrc).toContain('poweredByHeader: false');
    expect(nextConfigSrc).not.toMatch(
      /Access-Control-Allow-(?:Origin|Credentials|Methods|Headers)/
    );

    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
        const full = path.join(dir, ent.name);
        return ent.isDirectory() ? walk(full) : [full];
      });
    const pageFiles = walk(path.join(rootDir, 'pages')).filter((f) =>
      /\.(?:js|jsx|ts|tsx)$/.test(f)
    );
    for (const file of pageFiles) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src, path.relative(rootDir, file)).not.toMatch(
        /Access-Control-Allow-(?:Origin|Credentials|Methods|Headers)/
      );
    }
  });
});

it('изолированный первый визит получает стабильную группу без внешних запросов', async () => {
  vi.stubEnv('NEXT_PUBLIC_SITE_ISOLATED', 'true');
  vi.stubEnv('NEXT_PUBLIC_RECOMMENDATIONS_ENABLED', 'true');
  vi.stubEnv('SITE_RECOMMENDATIONS_EXPERIMENT', 'recommendations_v1');
  const request = pageRequest('/samara');
  request.cookies.set('vid', '00000031-1111-4222-8333-944455556666');
  const response = await proxy(request);
  expect(response.cookies.get('jaco_rec_experiment')?.value).toBe(
    'recommendations_v1.control'
  );
  expect(readServerRecommendationMode).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

it('при пустом токене не отправляет визит', async () => {
  vi.stubEnv('TRACKING_API_TOKEN', '  ');
  await proxy(pageRequest('/samara'));
  expect(fetchMock).not.toHaveBeenCalled();
});

it('возвращает HTML до окончания записи визита и передаёт ошибку фоновой задаче', async () => {
  let reject!: () => void;
  fetchMock.mockReturnValueOnce(
    new Promise((_, fail) => {
      reject = fail;
    })
  );
  const waitUntil = vi.fn();
  const response = await proxy(pageRequest('/samara'), { waitUntil });
  expect(response.status).toBe(200);
  expect(waitUntil).toHaveBeenCalledOnce();
  reject();
  await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
});
