import { afterEach, expect, it, vi } from 'vitest';
import { buildPurchasePayload, trackPurchase } from '@/utils/metrika';
import { getRecommendationExperiment, isRecommendationsEnabled } from '@/utils/recommendations';

vi.mock('@/components/store.js', () => ({
  useCitiesStore: { getState: () => ({ thisCity: null }) },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ['recommendations_v1.control', false, 'control'],
  ['recommendations_v1.treatment', true, 'treatment'],
  ['', true, null],
])('учитывает покупку при назначении %s', (tag, enabled, variant) => {
  vi.stubEnv('NEXT_PUBLIC_RECOMMENDATIONS_ENABLED', 'true');
  vi.stubGlobal('document', { cookie: 'jaco_rec_experiment=' + tag });
  const track = vi.fn();
  vi.stubGlobal('window', { umami: { track }, ym: vi.fn(), setTimeout: vi.fn() });
  expect(isRecommendationsEnabled()).toBe(enabled);
  const order = { order_id: '123', sum_order: 599, recommendationExperiment: getRecommendationExperiment() };
  vi.stubGlobal('document', { cookie: 'jaco_rec_mode=always' });
  trackPurchase(buildPurchasePayload({ order }));
  expect(track).toHaveBeenCalledExactlyOnceWith('purchase', {
    id: '123', order_id: '123', revenue: 599,
    ...(variant ? { experiment: 'recommendations_v1', variant } : {}),
  });
});

it.each([
  ['off', 'recommendations_v1.treatment', false, null],
  ['always', 'recommendations_v1.control', true, null],
  ['experiment', 'recommendations_v1.control', false, 'control'],
  ['experiment', 'recommendations_v1.treatment', true, 'treatment'],
  ['experiment', '', false, null],
])('управляет показом без сборочного флага: %s %s', (mode, tag, enabled, variant) => {
  vi.stubEnv('NEXT_PUBLIC_RECOMMENDATIONS_ENABLED', 'false');
  vi.stubGlobal('document', { cookie: 'jaco_rec_mode=' + mode + '; jaco_rec_experiment=' + tag });
  expect(isRecommendationsEnabled()).toBe(enabled);
  expect(getRecommendationExperiment()?.variant ?? null).toBe(variant);
});

it('не приписывает старый заказ эксперименту, в который вошли после его создания', () => {
  vi.stubGlobal('document', { cookie: 'jaco_rec_mode=experiment; jaco_rec_experiment=recommendations_v1.treatment' });
  const track = vi.fn();
  vi.stubGlobal('window', { umami: { track }, ym: vi.fn(), setTimeout: vi.fn() });
  trackPurchase(buildPurchasePayload({order: { order_id: '347', sum_order: 450 }}));
  expect(track).toHaveBeenCalledExactlyOnceWith('purchase', { id: '347', order_id: '347', revenue: 450 });
});
