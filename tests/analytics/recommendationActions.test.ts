import { cartLine, extraLine } from '../shared/cartFixtures';
import { siteApiMock } from '../shared/siteApiMock';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../../site/shared/api/client', () => ({
  api: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../site/shared/analytics/createMetrikaTracker', () => ({
  default: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));
vi.mock('@/site/shared/analytics/metrika', () => ({ reachGoal: vi.fn() }));
vi.mock('@/site/shared/lib/recommendationFeedback', () => ({
  notifyRecommendationAdded: vi.fn(),
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original()),
  persist: (initializer: unknown) => initializer,
}));

import { api as request } from '../../site/shared/api/client';
const api = siteApiMock(request);
function lastCart() {
  const request = api.mock.lastCall?.[1];
  if (request?.type !== 'save_user_actions_rec' || !('cart' in request)) {
    throw new Error('Ожидался запрос рекомендаций корзины');
  }
  return JSON.parse(request.cart);
}
import {
  useCartStore,
  useCitiesStore,
  useProfileStore,
} from '../../site/entities/session';
import { cartTotal } from '@/storefront/entities/cart';
import { notifyRecommendationAdded } from '@/site/shared/lib/recommendationFeedback';

const cart = useCartStore.getState();
const cities = useCitiesStore.getState();
const catalog = [17, 77, 88, 89, 90].map((id) => ({
  id,
  name: 'Товар ' + id,
  cat_id: id === 17 ? 7 : 4,
  price: 250,
}));
const track = vi.fn();
const vid = '352aac38-7dd2-4c0f-b7f5-d1997ac79461';
const sid = '6294da55-c09a-4b79-9a05-4e317fab1623';
const cartExperiment = {
  experiment: 'cart_set_addon_v1',
  variant: 'control',
  position: 2,
  item_id: 77,
};
const context = {
  surface: 'cart_upsell',
  recUuid: 'selected-list',
  position: 2,
  city: 1,
  cartExperiment,
};
const eventData = {
  experiment: 'cart_set_addon_v1',
  variant: 'control',
  surface: 'cart_upsell',
  rec_uuid: 'selected-list',
  item_id: 77,
  position: 2,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { umami: { track } });
  vi.stubGlobal('document', {
    cookie: `jaco_rec_mode=experiment; jaco_rec_experiment=recommendations_v1.control; vid=${vid}; sid=${sid}`,
  });
  useCartStore.setState({
    ...cart,
    items: [],
    allItems: catalog,
    plus: vi.fn(),
  });
  useCitiesStore.setState({
    thisCity: 'samara',
    thisCityList: [{ id: 1, name: 'Самара', link: 'samara' }],
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  useCartStore.setState(cart);
  useCitiesStore.setState(cities);
  vi.unstubAllGlobals();
});

it('отклоняет чужой город, неизвестные и недоступные товары без подмены каталога и событий', () => {
  const allItems = [
    ...catalog,
    { id: 101, price: 230 },
    { id: 102, cat_id: 7 },
    { id: 103, cat_id: 7, price: 123, is_show: 0 },
    { id: 104, cat_id: 7, price: -10 },
  ];
  // @ts-expect-error Имитируем старый каталог без цены у одного товара.
  useCartStore.setState({ allItems });
  for (const id of [100, 101, 102, 103, 104, '77x']) {
    cart.addRecommendationToCart(
      { item_id: id, cat_id: 7, price: 200 },
      context
    );
  }
  cart.addRecommendationToCart({ id: 77 }, { ...context, city: 'togliatti' });
  expect(useCartStore.getState().allItems).toBe(allItems);
  expect(useCartStore.getState().plus).not.toHaveBeenCalled();
  expect(notifyRecommendationAdded).not.toHaveBeenCalled();
  expect(track).not.toHaveBeenCalled();
  expect(api).not.toHaveBeenCalled();
});

it('сверяет цену с городом, сохраняет номер слота и добавляет ровно ту сумму, которую показывает', async () => {
  vi.spyOn(useProfileStore.getState(), 'saveUserActions').mockResolvedValue(
    undefined
  );
  useCartStore.setState({
    plus: cart.plus,
    items: [{ item_id: 42, count: 1, cat_id: 4, one_price: 50, all_price: 50 }],
    itemsCount: 1,
  });
  const assignment = {
    experiment: 'cart_set_addon_v1',
    variant: 'treatment',
    position: 2,
  };
  api.mockResolvedValueOnce({
    uuid: 'selected-list',
    cart_experiment: assignment,
    items: [
      { item_id: 100, price: 50 },
      { item_id: '77', one_price: 123, price: 125 },
      { item_id: 77 },
    ],
  });
  const result = await cart.getCartRecommendations(1, 6);
  expect(result.recommendations).toHaveLength(1);
  const [item] = result.recommendations;
  expect(item).toMatchObject({
    price: 250,
    one_price: 250,
    issued_position: 2,
  });
  expect(result.cart_experiment).toEqual({ ...assignment, item_id: 77 });
  cart.addRecommendationToCart(item, { ...context, city: 'samara' });
  const updated = useCartStore.getState();
  expect(updated.allItems).toBe(catalog);
  expect(updated.itemsOffDops).toHaveLength(2);
  expect(updated.allPrice).toBe(300);
  expect(cartTotal(updated)).toBe(300);
  expect(notifyRecommendationAdded).toHaveBeenCalledOnce();
  expect(track).toHaveBeenCalledOnce();
});

it('повторно проверяет доступность после показа ленты и не засчитывает отказ как покупку', async () => {
  useCartStore.setState({ items: [cartLine(42, 1, 50)] });
  api.mockResolvedValueOnce({ uuid: 'shown', items: [{ item_id: 77 }] });
  const { recommendations } = await cart.getCartRecommendations(1, 6);
  expect(recommendations).toHaveLength(1);
  useCartStore.setState({ allItems: catalog.filter((item) => item.id !== 77) });
  cart.addRecommendationToCart(recommendations[0], context);
  expect(useCartStore.getState().plus).not.toHaveBeenCalled();
  expect(notifyRecommendationAdded).not.toHaveBeenCalled();
  expect(api).toHaveBeenCalledOnce();
  expect(track).not.toHaveBeenCalled();
});

it('не присваивает эксперимент соседу недоступного блюда и не теряет действительный доп', async () => {
  useCartStore.setState({
    items: [cartLine(42, 1, 50)],
    allItems: [
      { id: 19, cat_id: 7, name: 'Соевый соус', price: 35 },
      { id: 18, cat_id: 7, name: 'Скрытый доп', price: 25, show_site: 0 },
    ],
  });
  api.mockResolvedValueOnce({
    uuid: 'extras',
    cart_experiment: {
      experiment: 'cart_set_addon_v1',
      variant: 'treatment',
      position: 1,
    },
    items: [{ item_id: 18 }, { item_id: 19, cat_id: 4, price: 14 }],
  });
  const result = await cart.getCartRecommendations(1, 6);
  expect(result.cart_experiment).toBeUndefined();
  expect(result.recommendations).toMatchObject([
    { item_id: 19, cat_id: 7, one_price: 35 },
  ]);
});

it('отправляет открытие рекомендации в оба канала с исходной позицией', async () => {
  await cart.trackRecommendationAction({
    ...context,
    action: 'opened',
    itemId: 77,
  });
  expect(track).toHaveBeenCalledExactlyOnceWith(
    'recommendation_open',
    eventData
  );
  expect(api).toHaveBeenCalledExactlyOnceWith(
    'profile',
    expect.objectContaining({
      action: 'opened',
      uuid: 'selected-list',
      item_id: 77,
      position: 2,
      surface: 'cart_upsell',
    })
  );
});

it('не присваивает обычной корзине метку карточки товара', async () => {
  document.cookie =
    'jaco_rec_mode=experiment; jaco_rec_experiment=recommendations_v1.treatment';
  await cart.trackRecommendationAction({
    ...context,
    cartExperiment: null,
    action: 'opened',
    itemId: 77,
  });
  expect(track.mock.lastCall![1]).toEqual({
    surface: 'cart_upsell',
    rec_uuid: 'selected-list',
    item_id: 77,
    position: 2,
  });
  await cart.trackRecommendationAction({
    ...context,
    surface: 'item_page',
    action: 'opened',
    itemId: 77,
  });
  expect(track.mock.lastCall![1]).toMatchObject({
    experiment: 'recommendations_v1',
    variant: 'treatment',
    surface: 'item_page',
  });
});

it('запрашивает серверное назначение для старой контрольной группы и находит выданный слот до фильтрации', async () => {
  useCartStore.setState({
    items: [cartLine(42, 1, 50)],
    dopListCart: [extraLine(17)],
  });
  const assignment = {
    experiment: 'cart_set_addon_v1',
    variant: 'treatment',
    position: 2,
  };
  api.mockResolvedValueOnce({
    uuid: 'cart-list',
    cart_experiment: assignment,
    items: [{ item_id: 17 }, { item_id: 77 }],
  });
  const result = await cart.getCartRecommendations(1, 6);
  expect(api.mock.lastCall![1]).toMatchObject({
    surface: 'cart_upsell',
    cart_experiment: 'cart_set_addon_v1',
    vid,
    sid,
    excluded_item_ids: '[42,17]',
  });
  expect(result.cart_experiment).toEqual({ ...assignment, item_id: 77 });
  expect(result.recommendations.map((item) => item.item_id)).toEqual([77]);
  expect(result.recommendations[0].issued_position).toBe(2);
});

it('в постоянном режиме запрашивает обычную выдачу, в выключенном не делает запросов', async () => {
  useCartStore.setState({ items: [cartLine(42, 1, 50)] });
  document.cookie = 'jaco_rec_mode=always';
  api.mockResolvedValueOnce({
    uuid: 'cart-list',
    items: [{ item_id: 88 }],
    cart_experiment: cartExperiment,
  });
  const result = await cart.getCartRecommendations(1, 6);
  expect(result.recommendations.map((item) => item.item_id)).toEqual([88]);
  expect(result).not.toHaveProperty('cart_experiment');
  for (const key of ['cart_experiment', 'vid', 'sid', 'excluded_item_ids'])
    expect(api.mock.lastCall![1]).not.toHaveProperty(key);
  document.cookie = 'jaco_rec_mode=off';
  expect(await cart.getCartRecommendations(1, 6)).toEqual({
    recommendations: [],
    rec_uuid: '',
  });
  expect(api).toHaveBeenCalledTimes(1);
});

it('считает добавление только после фактического изменения количества', () => {
  const item = { id: 77 };
  cart.addRecommendationToCart(item, context);
  expect(track).not.toHaveBeenCalled();
  expect(api).not.toHaveBeenCalled();
  useCartStore.setState({
    plus: (id) => useCartStore.setState({ items: [cartLine(id, 1, 250)] }),
  });
  cart.addRecommendationToCart(item, context);
  expect(track).toHaveBeenCalledExactlyOnceWith(
    'recommendation_add',
    eventData
  );
  expect(api).toHaveBeenCalledExactlyOnceWith(
    'profile',
    expect.objectContaining({
      action: 'added',
      uuid: 'selected-list',
      item_id: 77,
      position: 2,
      surface: 'cart_upsell',
    })
  );
});

it('после переключения с самовывоза на доставку запрашивает активную точку и отбрасывает запоздавший ответ', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  useCartStore.setState({
    items: [cartLine(77, 1, 250)],
    typeOrder: 'pic',
    orderPic: { id: 12 },
    orderAddr: { point_id: 15 },
  });
  let resolvePickup!: (value: unknown) => void;
  api
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePickup = resolve;
        })
    )
    .mockResolvedValueOnce({
      rec_id: 'delivery',
      items: [{ item_id: 88, name: 'Для доставки' }],
    });
  const pickup = cart.getCartRecommendations(1);
  useCartStore.setState({ typeOrder: 'dev' });
  const delivery = await cart.getCartRecommendations(1);
  expect(api.mock.calls.map((call) => call[1])).toMatchObject([
    { point_id: 12 },
    { point_id: 15 },
  ]);
  resolvePickup({
    rec_id: 'pickup',
    items: [{ item_id: 89, name: 'Для самовывоза' }],
  });
  expect(await pickup).toEqual({ recommendations: [], rec_uuid: '' });
  expect(delivery.rec_uuid).toBe('delivery');
  expect(delivery.recommendations.map((item) => item.item_id)).toEqual([88]);
  useCartStore.setState({ orderAddr: null });
  await cart.getCartRecommendations(1);
  expect(api.mock.lastCall![1]).toHaveProperty('point_id', 0);
});

it('исключает блюда и допы при открытии и принимает новую корзину только в следующем запросе', async () => {
  const openingItems = [{ item_id: 77, count: 1 }];
  useCartStore.setState({
    items: openingItems.map(({ item_id, count }) => cartLine(item_id, count)),
    dopListCart: [extraLine(17)],
  });
  const response = {
    rec_id: 'issued',
    items: [17, 77, 89, 90].map((item_id) => ({ item_id })),
  };
  let finish!: (value: unknown) => void;
  api
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    )
    .mockResolvedValueOnce(response);
  const pending = cart.getCartRecommendations(1, 8);
  expect(lastCart()).toEqual(openingItems);
  const changedItems = [...openingItems, { item_id: 89, count: 2 }];
  useCartStore.setState({
    items: changedItems.map(({ item_id, count }) => cartLine(item_id, count)),
    dopListCart: [extraLine(90)],
  });
  finish(response);
  const initial = await pending;
  expect(initial.recommendations.map((item) => item.item_id)).toEqual([89, 90]);
  expect(initial.rec_uuid).toBe('issued');
  const next = await cart.getCartRecommendations(1, 6);
  expect(lastCart()).toEqual(changedItems);
  expect(api.mock.lastCall![1]).toHaveProperty('limit', 6);
  expect(next.recommendations.map((item) => item.item_id)).toEqual([17]);
  useCartStore.setState({ items: [] });
  expect(await cart.getCartRecommendations(1, 6)).toEqual({
    recommendations: [],
    rec_uuid: '',
  });
  expect(api).toHaveBeenCalledTimes(2);
});
