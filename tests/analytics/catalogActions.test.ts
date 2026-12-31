import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { changeProductQuantity } from '@/site/widgets/product/model/productActions';
import { reachGoalSplit } from '@/site/shared/analytics/metrika';

const cart = vi.hoisted(() => ({
  items: [] as { item_id: number; count: number }[],
  plus: vi.fn(),
  minus: vi.fn(),
}));
vi.mock('@/site/entities/session', () => ({
  useCartStore: { getState: () => cart },
  useCitiesStore: { getState: () => ({ thisCityRu: 'Самара' }) },
}));
vi.mock('@/site/shared/analytics/metrika', () => ({ reachGoalSplit: vi.fn() }));

const item = {
  id: 21,
  cat_id: 14,
  name: 'Пепперони',
  price: 659,
  cat_name: 'Пицца',
};

beforeEach(() => {
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: true }),
    ymDataLayer: [],
  });
  cart.items = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('не отправляет событие добавления, если корзина отклонила приборы или достигнут лимит', () => {
  changeProductQuantity(item, true, 'Главная');
  expect(cart.plus).toHaveBeenCalledWith(21, 14);
  expect(window.ymDataLayer).toEqual([]);
  expect(reachGoalSplit).not.toHaveBeenCalled();
});

it('регистрирует добавление из каталога и удаление в модалке с разными источниками', () => {
  cart.plus.mockImplementationOnce((id) => {
    cart.items = [{ item_id: id, count: 1 }];
  });
  cart.minus.mockImplementationOnce(() => {
    cart.items = [];
  });
  const params = { city: 'Самара', tovar: 'Пепперони', category: 'Пицца' };
  const product = {
    id: 21,
    name: 'Пепперони',
    category: 'Пицца',
    quantity: 1,
    position: 1,
  };

  changeProductQuantity(item, true, 'Главная');
  changeProductQuantity(item, false, 'Модалка товара');
  expect(cart.minus).toHaveBeenCalledWith(21);
  expect(reachGoalSplit).toHaveBeenCalledWith(
    'add_to_cart',
    { ...params, platform: 'mobile', view: 'Главная' },
    params
  );
  expect(reachGoalSplit).toHaveBeenCalledWith(
    'remove_from_cart',
    { ...params, platform: 'mobile', view: 'Модалка товара' },
    params
  );
  expect(window.ymDataLayer).toEqual([
    {
      ecommerce: {
        currencyCode: 'RUB',
        add: { products: [{ ...product, price: 659 }] },
      },
    },
    { ecommerce: { currencyCode: 'RUB', remove: { products: [product] } } },
  ]);
});
