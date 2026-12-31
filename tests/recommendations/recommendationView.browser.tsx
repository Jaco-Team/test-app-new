import { findElement } from '../shared/required';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import RecommendationMobileList from '../../site/features/recommendations/ui/recommendationMobileList';

vi.mock('@/site/shared/lib/recommendations', async (original) => ({
  ...(await original()),
  isRecommendationsEnabled: () => true,
  getRecommendationExperiment: () => ({
    experiment: 'recommendations_v1',
    variant: 'treatment',
  }),
}));

const recommendation = { item_id: 123, name: 'Морс', one_price: 40 };
const track = vi.fn();
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal('umami', { track });
  track.mockClear();
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:180px';
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function render(
  props: React.ComponentProps<typeof RecommendationMobileList>
) {
  await act(async () =>
    root.render(
      <RecommendationMobileList recommendations={[recommendation]} {...props} />
    )
  );
}

// Ждём кадра, в котором браузер вычислил реальное пересечение этой карточки.
function readIntersection() {
  return new Promise((resolve) => {
    const observer = new IntersectionObserver(([entry]) => {
      observer.disconnect();
      resolve(entry.intersectionRatio);
    });
    observer.observe(findElement(host, '[role="group"]'));
  });
}

it('отмечает только увиденную выдачу, один раз на поверхность даже при повторном открытии', async () => {
  host.style.top = '150vh';
  await render({ recUuid: 'view-scroll' });
  expect(await readIntersection()).toBe(0);
  expect(track).not.toHaveBeenCalled();

  host.style.top = '0';
  await expect.poll(() => track.mock.calls.length).toBe(1);
  expect(track).toHaveBeenCalledWith('recommendation_view', {
    experiment: 'recommendations_v1',
    variant: 'treatment',
    surface: 'item_page',
    rec_uuid: 'view-scroll',
    item_id: 123,
    position: 1,
  });
  await act(async () => root.render(null));
  await render({ recUuid: 'view-scroll' });
  expect(await readIntersection()).toBeGreaterThan(0);
  expect(track).toHaveBeenCalledTimes(1);

  await render({ variant: 'cart', recUuid: 'view-scroll' });
  await expect.poll(() => track.mock.calls.length).toBe(2);
  expect(track.mock.lastCall![1]).toEqual({
    surface: 'cart_upsell',
    rec_uuid: 'view-scroll',
    item_id: 123,
    position: 1,
  });
});

it('отмечает экспериментальный слот только при его появлении, в том числе после удаления дубля перед ним', async () => {
  const style = document.createElement('style');
  style.textContent =
    '.RecommendationModalCardMobileItem:nth-child(2) {position:fixed;top:150vh}';
  document.head.appendChild(style);
  const props = {
    variant: 'cart' as const,
    recUuid: 'cart-slot-view',
    recommendations: [
      recommendation,
      { item_id: 456, name: 'Дополнение', one_price: 199, issued_position: 3 },
    ],
    cartExperiment: {
      experiment: 'cart_set_addon_v1',
      variant: 'treatment',
      position: 3,
      item_id: 456,
    },
  };
  try {
    await render(props);
    await expect.poll(() => track.mock.calls.length).toBe(1);
    expect(track.mock.calls[0]).toEqual([
      'recommendation_view',
      {
        experiment: 'cart_set_addon_v1',
        variant: 'treatment',
        surface: 'cart_upsell',
        rec_uuid: props.recUuid,
        item_id: 123,
        position: 1,
      },
    ]);
    style.textContent =
      '.RecommendationModalCardMobileItem:nth-child(2) {position:fixed;top:0}';
    await expect.poll(() => track.mock.calls.length).toBe(2);
    expect(track.mock.lastCall).toEqual([
      'recommendation_slot_view',
      {
        experiment: 'cart_set_addon_v1',
        variant: 'treatment',
        surface: 'cart_upsell',
        rec_uuid: props.recUuid,
        item_id: 456,
        position: 3,
      },
    ]);
    await act(async () => root.render(null));
    await render(props);
    expect(await readIntersection()).toBeGreaterThan(0);
    expect(track).toHaveBeenCalledTimes(2);
  } finally {
    style.remove();
  }
});

it('дожидается возврата во вкладку и проверяет текущее положение карточки', async () => {
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  await render({ recUuid: 'view-background' });
  expect(await readIntersection()).toBeGreaterThan(0);
  expect(track).not.toHaveBeenCalled();

  host.style.top = '150vh';
  visibility.mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(await readIntersection()).toBe(0);
  expect(track).not.toHaveBeenCalled();
  host.style.top = '0';
  await expect.poll(() => track.mock.calls.length).toBe(1);
});

it('исключает соусы и ленты без идентификатора выдачи', async () => {
  await render({
    variant: 'cart',
    requiresRecommendationsEnabled: false,
    recUuid: 'sauce-list',
  });
  expect(await readIntersection()).toBeGreaterThan(0);
  await render({ variant: 'cart' });
  expect(await readIntersection()).toBeGreaterThan(0);
  expect(track).not.toHaveBeenCalled();
});
