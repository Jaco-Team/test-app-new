import { afterEach, expect, it, vi } from 'vitest';
import { createRecommendationModeReader } from '../../site/shared/api/serverRecommendationMode';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('объединяет одновременные запросы и обновляет настройку после TTL', async () => {
  vi.useFakeTimers();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ st: true, mode: null }))
    .mockResolvedValueOnce(Response.json({ st: true, mode: 'always' }));
  vi.stubGlobal('fetch', fetchMock);
  const read = createRecommendationModeReader();
  expect(await Promise.all([read(), read(), read()])).toEqual([
    null,
    null,
    null,
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(30001);
  expect(await read()).toBe('always');
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('не оставляет просроченный эксперимент при ошибке и восстанавливается после паузы', async () => {
  vi.useFakeTimers();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ st: true, mode: 'experiment' }))
    .mockRejectedValueOnce(new Error('timeout'))
    .mockResolvedValueOnce(Response.json({ st: true, mode: 'off' }));
  vi.stubGlobal('fetch', fetchMock);
  const read = createRecommendationModeReader();
  expect(await read()).toBe('experiment');
  await vi.advanceTimersByTimeAsync(30000);
  expect(await read()).toBe('off');
  expect(await read()).toBe('off');
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(5000);
  expect(await read()).toBe('off');
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it.each([
  { st: false, mode: 'experiment' },
  { st: true },
  { st: true, mode: 'unknown' },
])('отличает повреждённый ответ от ещё не заданного режима', async (body) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
  expect(await createRecommendationModeReader()()).toBe('off');
});

it('при сбое чтения сохраняет подтверждённый always, затем применяет новый выбор Шефа', async () => {
  vi.useFakeTimers();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ st: true, mode: 'always' }))
    .mockRejectedValueOnce(new Error('timeout'))
    .mockResolvedValueOnce(Response.json({ st: true, mode: 'experiment' }));
  vi.stubGlobal('fetch', fetchMock);
  const read = createRecommendationModeReader();
  expect(await read()).toBe('always');
  await vi.advanceTimersByTimeAsync(30000);
  expect(await read()).toBe('always');
  await vi.advanceTimersByTimeAsync(5000);
  expect(await read()).toBe('experiment');
});
