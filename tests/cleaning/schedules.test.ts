import { assert, afterEach, describe, expect, it, vi } from 'vitest';

import handler from '../../pages/api/cleaning/[location]/[document]';
import {
  CLEANING_SCHEDULES,
  getCleaningSchedule,
  getCleaningSchedulePaths,
} from '../../site/shared/lib/cleaningSchedules';

const locations = Object.keys(CLEANING_SCHEDULES);
const locationSlugs = locations.flatMap((location) => [
  location,
  location.replaceAll('-', '_'),
]);

type CleaningBody = Buffer | { error: string };

function response() {
  const headers = new Map<string, string>();
  let statusCode = 0;
  let body: CleaningBody | undefined;
  const send = vi.fn((value: CleaningBody) => {
    body = value;
  });
  const json = vi.fn((value: CleaningBody) => {
    body = value;
  });
  return {
    headers,
    send,
    json,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    setHeader(key: string, value: string) {
      headers.set(key.toLowerCase(), value);
    },
    status(code: number) {
      statusCode = code;
      return { json, send };
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('графики уборки', () => {
  it('разрешает ровно семь известных кафе и соответствующие PDF', () => {
    expect(locations).toHaveLength(7);
    expect(getCleaningSchedulePaths()).toHaveLength(14);
    for (const location of locations) {
      const schedule = getCleaningSchedule(location, 'guest-toilet');
      expect(schedule).toMatchObject({
        location,
        documentSlug: 'guest-toilet',
        goalId: expect.stringMatching(/^open_cleaning_/),
      });
      assert.isNotNull(schedule);
      expect(new URL(schedule.url).hostname).toBe('storage.yandexcloud.net');
      expect(schedule.url).toContain(`/${location}/guest-toilet.pdf`);
    }
    expect(getCleaningSchedule('../other', 'guest-toilet')).toBeNull();
    expect(getCleaningSchedule('kuybysheva-113', 'private')).toBeNull();
    expect(getCleaningSchedule('kuybysheva-113', 'toString')).toBeNull();
  });

  it.each(locations)(
    'ссылка с подчёркиванием открывает тот же график %s',
    (location) => {
      const alias = location.replaceAll('-', '_');
      expect(getCleaningSchedule(alias, 'guest-toilet')).toEqual(
        getCleaningSchedule(location, 'guest-toilet')
      );
      expect(getCleaningSchedulePaths()).toContainEqual({
        params: { location: alias, document: 'guest-toilet' },
      });
    }
  );

  it('каждый статический маршрут соответствует известному графику', () => {
    const paths = getCleaningSchedulePaths();
    expect(
      new Set(
        paths.map(({ params }) => `${params.location}/${params.document}`)
      ).size
    ).toBe(paths.length);
    for (const { params } of paths) {
      expect(
        getCleaningSchedule(params.location, params.document)
      ).not.toBeNull();
    }
  });

  it('возвращает 404 для неизвестного кафе или документа, не вызывая S3', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    for (const query of [
      { location: 'unknown', document: 'guest-toilet' },
      { location: 'kuybysheva-113', document: 'unknown' },
      { location: 'https://example.com', document: 'guest-toilet' },
      { location: 'unknown_47', document: 'guest-toilet' },
      { location: 'kuybysheva_113', document: 'toString' },
    ]) {
      const res = response();
      await handler({ method: 'GET', query }, res);
      expect(res.statusCode).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('не позволяет использовать маршрут для другого метода', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = response();

    await handler(
      {
        method: 'POST',
        query: { location: locations[0], document: 'guest-toilet' },
      },
      res
    );

    expect(res.statusCode).toBe(405);
    expect(res.headers.get('allow')).toBe('GET');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(locationSlugs)(
    'отдаёт PDF для %s с запретом кеширования',
    async (location) => {
      const bytes = new Uint8Array([37, 80, 68, 70, 45]);
      const fetchMock = vi
        .fn()
        .mockResolvedValue(
          new Response(bytes, {
            headers: { 'Content-Type': 'application/pdf' },
          })
        );
      vi.stubGlobal('fetch', fetchMock);
      const res = response();

      await handler(
        { method: 'GET', query: { location, document: 'guest-toilet' } },
        res
      );

      expect(res.statusCode).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/pdf');
      expect(res.headers.get('cache-control')).toContain('no-store');
      expect(res.headers.get('content-disposition')).toContain('inline;');
      expect(res.body).toEqual(Buffer.from(bytes));
      const [sourceUrl, options] = fetchMock.mock.calls[0];
      expect(sourceUrl.hostname).toBe('storage.yandexcloud.net');
      expect(sourceUrl.pathname).toContain(
        `/${location.replaceAll('_', '-')}/guest-toilet.pdf`
      );
      expect(sourceUrl.searchParams.has('viewer_version')).toBe(true);
      expect(options.cache).toBe('no-store');
    }
  );

  it.each([
    { ok: false, headers: { get: () => 'application/pdf' } },
    { ok: true, headers: { get: () => 'text/html' } },
  ])('отклоняет отсутствующий PDF и ответ другого типа', async (reply) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply));
    const res = response();

    await handler(
      {
        method: 'GET',
        query: { location: locations[0], document: 'guest-toilet' },
      },
      res
    );

    expect(res.statusCode).toBe(502);
    expect(res.send).not.toHaveBeenCalled();
  });

  const maxBytes = 5 * 1024 * 1024;
  async function readSchedule(upstream: Response) {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(upstream));
    const res = response();
    await handler(
      {
        method: 'GET',
        query: { location: locations[0], document: 'guest-toilet' },
      },
      res
    );
    return res;
  }

  it('отменяет загрузку до первого чтения при превышении Content-Length', async () => {
    const source = { pull: vi.fn(), cancel: vi.fn() };
    const res = await readSchedule(
      new Response(new ReadableStream(source, { highWaterMark: 0 }), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Length': String(maxBytes + 1),
        },
      })
    );

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: 'Invalid Document' });
    expect(source.pull).not.toHaveBeenCalled();
    expect(source.cancel).toHaveBeenCalledOnce();
  });

  it.each([undefined, '1'])(
    'прерывает поток свыше 5 МиБ при Content-Length %s',
    async (declaredLength) => {
      const headers = new Headers({ 'Content-Type': 'application/pdf' });
      if (declaredLength !== undefined)
        headers.set('Content-Length', declaredLength);
      const source = {
        pull: vi
          .fn()
          .mockImplementationOnce((controller) =>
            controller.enqueue(new Uint8Array(maxBytes))
          )
          .mockImplementationOnce((controller) =>
            controller.enqueue(new Uint8Array(1))
          )
          .mockImplementation((controller) => controller.close()),
        cancel: vi.fn(),
      };
      const res = await readSchedule(
        new Response(new ReadableStream(source, { highWaterMark: 0 }), {
          headers,
        })
      );

      expect(res.statusCode).toBe(502);
      expect(res.body).toEqual({ error: 'Invalid Document' });
      expect(res.send).not.toHaveBeenCalled();
      expect(source.pull).toHaveBeenCalledTimes(2);
      expect(source.cancel).toHaveBeenCalledOnce();
    }
  );

  it('сохраняет PDF размером ровно 5 МиБ и сообщает его фактическую длину', async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(maxBytes - 1));
        controller.enqueue(Uint8Array.of(42));
        controller.close();
      },
    });
    const res = await readSchedule(
      new Response(body, {
        headers: { 'Content-Type': 'application/pdf' },
      })
    );

    expect(res.statusCode).toBe(200);
    expect(res.headers.get('content-length')).toBe(String(maxBytes));
    assert(Buffer.isBuffer(res.body));
    expect(res.body.length).toBe(maxBytes);
    expect(res.body.at(-1)).toBe(42);
  });

  it('возвращает контролируемую ошибку при сбое S3', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    const res = response();

    await handler(
      {
        method: 'GET',
        query: { location: locations[0], document: 'guest-toilet' },
      },
      res
    );

    expect(res.statusCode).toBe(502);
    expect(res.send).not.toHaveBeenCalled();
  });
});
