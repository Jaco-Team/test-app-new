import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../../components/api.js', () => ({ api: vi.fn().mockResolvedValue({}) }));
vi.mock('../../components/useYandexMetrika', () => ({ default: vi.fn() }));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));
vi.mock('@/utils/metrika', () => ({ reachGoal: vi.fn() }));
vi.mock('@/utils/recommendationFeedback', () => ({ notifyRecommendationAdded: vi.fn() }));
vi.mock('@/utils/recommendations', async original => ({
  ...await original(),
  isRecommendationsEnabled: () => true,
  getRecommendationExperiment: () => ({ experiment: 'recommendations_v1', variant: 'treatment' }),
}));
vi.mock('zustand/middleware', async original => ({ ...await original(), persist: initializer => initializer }));

import { api } from '../../components/api.js';
import { useCartStore } from '../../components/store.js';

const cart = useCartStore.getState();
const track = vi.fn();
const context = { surface: 'cart_upsell', recUuid: 'selected-list', position: 2, city: 1 };
const eventData = {
  experiment: 'recommendations_v1', variant: 'treatment',
  surface: 'cart_upsell', rec_uuid: 'selected-list', item_id: 77, position: 2,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { umami: { track } });
  useCartStore.setState({ ...cart, items: [], allItems: [{ id: 77 }], plus: vi.fn() });
});
afterEach(() => {
  useCartStore.setState(cart);
  vi.unstubAllGlobals();
});

it('отправляет открытие рекомендации в оба канала с исходной позицией', async () => {
  await cart.trackRecommendationAction({ ...context, action: 'opened', itemId: 77 });
  expect(track).toHaveBeenCalledExactlyOnceWith('recommendation_open', eventData);
  expect(api).toHaveBeenCalledExactlyOnceWith('profile', expect.objectContaining({
    action: 'opened', uuid: 'selected-list', item_id: 77, position: 2, surface: 'cart_upsell',
  }));
});

it('считает добавление только после фактического изменения количества', () => {
  const item = { id: 77 };
  cart.addRecommendationToCart(item, context);
  expect(track).not.toHaveBeenCalled();
  expect(api).not.toHaveBeenCalled();
  useCartStore.setState({ plus: id => useCartStore.setState({ items: [{ item_id: id, count: 1 }] }) });
  cart.addRecommendationToCart(item, context);
  expect(track).toHaveBeenCalledExactlyOnceWith('recommendation_add', eventData);
  expect(api).toHaveBeenCalledExactlyOnceWith('profile', expect.objectContaining({
    action: 'added', uuid: 'selected-list', item_id: 77, position: 2, surface: 'cart_upsell',
  }));
});

it('после переключения с самовывоза на доставку запрашивает активную точку и отбрасывает запоздавший ответ', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  useCartStore.setState({ items: [{item_id: 77, count: 1}], typeOrder: 'pic', orderPic: {id: 12}, orderAddr: {point_id: 15} });
  let resolvePickup;
  api.mockImplementationOnce(() => new Promise(resolve => { resolvePickup = resolve; }))
    .mockResolvedValueOnce({rec_id: 'delivery', items: [{item_id: 88, name: 'Для доставки'}]});
  const pickup = cart.getCartRecommendations(1);
  useCartStore.setState({typeOrder: 'dev'});
  const delivery = await cart.getCartRecommendations(1);
  expect(api.mock.calls.map(call => call[1].point_id)).toEqual([12, 15]);
  resolvePickup({rec_id: 'pickup', items: [{item_id: 89, name: 'Для самовывоза'}]});
  expect(await pickup).toEqual({ recommendations: [], rec_uuid: '' });
  expect(delivery.rec_uuid).toBe('delivery');
  expect(delivery.recommendations.map(item => item.item_id)).toEqual([88]);
  useCartStore.setState({orderAddr: null});
  await cart.getCartRecommendations(1);
  expect(api.mock.lastCall[1].point_id).toBe(0);
});

it('исключает блюда и допы при открытии и принимает новую корзину только в следующем запросе', async () => {
  const openingItems = [{item_id: 77, count: 1}];
  useCartStore.setState({items: openingItems, dopListCart: [{item_id: 17}]});
  const response = {rec_id: 'issued', items: [17, 77, 89, 90].map(item_id => ({item_id}))};
  let finish;
  api.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(response);
  const pending = cart.getCartRecommendations(1, 8);
  expect(JSON.parse(api.mock.lastCall[1].cart)).toEqual(openingItems);
  const changedItems = [...openingItems, {item_id: 89, count: 2}];
  useCartStore.setState({items: changedItems, dopListCart: [{item_id: 90}]});
  finish(response);
  const initial = await pending;
  expect(initial.recommendations.map(item => item.item_id)).toEqual([89, 90]);
  expect(initial.rec_uuid).toBe('issued');
  const next = await cart.getCartRecommendations(1, 6);
  expect(JSON.parse(api.mock.lastCall[1].cart)).toEqual(changedItems);
  expect(api.mock.lastCall[1].limit).toBe(6);
  expect(next.recommendations.map(item => item.item_id)).toEqual([17]);
  useCartStore.setState({items: []});
  expect(await cart.getCartRecommendations(1, 6)).toEqual({recommendations: [], rec_uuid: ''});
  expect(api).toHaveBeenCalledTimes(2);
});
