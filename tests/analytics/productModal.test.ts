import { siteApiMock } from '../shared/siteApiMock';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api as request } from '@/site/shared/api/client';
const api = siteApiMock(request);
import { useHomeStore, useProfileStore } from '@/site/entities/session';
import { productData } from '@/site/entities/session/model/productData';

vi.mock('@/site/shared/api/client', () => ({ api: vi.fn() }));
vi.mock('@/site/shared/analytics/createMetrikaTracker', () => ({
  default: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original()),
  persist: (initializer: unknown) => initializer,
}));

const roll = {
  id: 205,
  name: 'Каравелла',
  link: 'roll',
  cat_id: 3,
  size_pizza: 0,
  tags: ['14'],
  count_part: 8,
  weight: 267,
  price: '359',
  img_app: 'roll-image',
  tmp_desc: 'Состав блюда',
  marc_desc: 'Описание',
  kkal: '156',
  protein: '6,9',
  fat: '7.5',
  carbohydrates: '15,4',
};
const set = {
  id: '12',
  name: 'Сет',
  cat_id: 4,
  link: 'set',
  items: [roll, roll],
  weight: '1 120',
};
const home = useHomeStore.getState();

beforeEach(() => {
  const location = new URL('https://example.com/samara?utm=A%2FB#offer');
  const pushState = vi.fn((_state: unknown, _: string, url: string) => {
    location.href = new URL(url, location).href;
  });
  vi.stubGlobal('window', {
    location,
    history: {
      pushState,
      replaceState: vi.fn(),
      state: { __N: true, key: 'next-route' },
    },
    ymDataLayer: [],
  });
  vi.stubGlobal('document', { cookie: 'jaco_rec_mode=off' });
  useProfileStore.setState({ saveUserActions: vi.fn() });
});

afterEach(() => {
  useHomeStore.setState(home);
  useProfileStore.setState(useProfileStore.getInitialState());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('различает состав и описание, сохраняет повторы роллов и БЖУ каждого блюда', () => {
  const { product, catalog } = productData(set);
  expect(product.weight).toBe('1120');
  expect(product.rollsData).toHaveLength(2);
  expect(product.rollsData?.[1]).toMatchObject({
    id: 205,
    description: 'Описание',
    ingredients: 'Состав блюда',
    calories: 156,
    weight: 267,
    nutrition: { proteins: 6.9, fats: 7.5, carbohydrates: 15.4 },
  });
  expect(catalog[0]).toMatchObject({
    id: '205',
    count_part: '8',
    tags: [14],
    img_app: 'roll-image',
  });
  expect(
    productData({ ...roll, protein: null, fat: '0' }).product.nutrition
  ).toEqual({
    proteins: undefined,
    fats: 0,
    carbohydrates: 15.4,
  });
});

it('возвращает ссылку сета при закрытии вложенного блюда и сохраняет метки и хэш', async () => {
  api.mockResolvedValueOnce(set).mockResolvedValueOnce(roll);
  await home.getItem('home', 'samara', set.id);
  home.navigate('set');
  await home.getItem('home', 'samara', roll.id, 'set');
  expect(window.location.search).toBe('?utm=A%2FB&item=roll');
  expect(vi.mocked(window.history.pushState).mock.lastCall?.[0]).toMatchObject({
    item_id: 205,
    parent_id: '12',
  });
  expect(window.ymDataLayer?.[1]).toHaveProperty(
    'ecommerce.detail.products.0',
    expect.objectContaining({ id: 205, name: roll.name })
  );
  home.closeItemModal();
  expect(window.location.search).toBe('?utm=A%2FB&item=set');
  expect(useHomeStore.getState()).toMatchObject({
    typeModal: 'set',
    openItemCard: false,
    isOpenModal: true,
  });
  home.closeModal();
  expect(window.location.href).toBe(
    'https://example.com/samara?utm=A%2FB#offer'
  );
});

it('не дублирует запись истории по прямой ссылке, открывает валидный товар без ссылки', async () => {
  window.location.search = '?item=roll';
  api
    .mockResolvedValueOnce(roll)
    .mockResolvedValueOnce({ ...roll, link: null });
  await home.getItem('home', 'samara', roll.id);
  expect(window.history.pushState).not.toHaveBeenCalled();
  expect(window.history.replaceState).toHaveBeenCalledWith(
    expect.objectContaining({ __N: true, key: 'next-route', item_id: roll.id }),
    ''
  );
  await home.getItem('home', 'samara', roll.id);
  expect(useHomeStore.getState().isOpenModal).toBe(true);
  expect(window.location.search).toBe('');
});

it('не показывает отсутствующий товар и не регистрирует его просмотр', async () => {
  window.location.search = '?item=missing';
  api.mockResolvedValueOnce({ st: false });
  await home.getItem('home', 'samara', 9999);
  expect(window.location.search).toBe('');
  expect(window.ymDataLayer).toEqual([]);
  expect(useHomeStore.getState().isOpenModal).toBe(false);
});

it('не открывает запоздавший ответ после ухода со страницы', async () => {
  api.mockResolvedValueOnce(roll);
  const pending = home.getItem('home', 'samara', roll.id);
  home.resetProductDialogs();
  await pending;
  expect(window.history.pushState).not.toHaveBeenCalled();
  expect(useHomeStore.getState().isOpenModal).toBe(false);
});

it('не открывает ролл, когда за время загрузки уже закрыли состав', async () => {
  api.mockResolvedValueOnce(set).mockResolvedValueOnce(roll);
  await home.getItem('home', 'samara', set.id);
  home.navigate('set');
  const pending = home.getItem('home', 'samara', roll.id, 'set');
  home.navigate('start');
  await pending;
  expect(window.location.search).toBe('?utm=A%2FB&item=set');
  expect(useHomeStore.getState()).toMatchObject({
    typeModal: 'start',
    openItemCard: false,
    isOpenModal: true,
  });
});
