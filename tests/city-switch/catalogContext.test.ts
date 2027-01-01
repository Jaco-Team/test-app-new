import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCartStore,
  useCitiesStore,
  useHomeStore,
  useProfileStore,
} from '@/site/entities/session';
import type { Banner } from '@/site/entities/session/types';
import { getPromotionItems } from '@/site/features/promotion/model/promotionData';
import { isHomeCatalogItemVisible } from '@/storefront/shared/lib/homeCatalogFilter';
import { api } from '@/site/shared/api/client';
import { siteApiMock } from '../shared/siteApiMock';

vi.mock('@/site/shared/api/client', () => ({
  api: vi.fn(),
  apiAddress: vi.fn(),
  endPaymentFlow: vi.fn(),
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  reachGoalMain: vi.fn(),
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));

const request = siteApiMock(api);
const home = useHomeStore.getState;
const storage = new Map<string, string>();
const samara = 'samara';
const togliatti = 'togliatti';
const changeCity = (city: string) =>
  useCitiesStore.setState({ thisCity: city });

function pending() {
  let resolve!: (value: unknown) => void;
  request.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    })
  );
  return resolve;
}

beforeEach(() => {
  storage.clear();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  });
  changeCity(samara);
  useHomeStore.setState(useHomeStore.getInitialState(), true);
  useProfileStore.setState({ saveUserActions: vi.fn() });
  request.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  {
    section: 'каталог',
    load: (city: string) => home().getItemsCat('home', city),
    payload: (name: string) => ({ main_cat: [{ name }], items: [{ name }] }),
    current: () => [
      home().itemsCatCity,
      home().category[0]?.name,
      home().CatsItems[0]?.name,
    ],
  },
  {
    section: 'баннеры',
    load: (city: string) => home().getBanners('home', city),
    payload: (name: string) => ({ banners: [{ name }] }),
    current: () => [home().bannersCity, home().bannerList[0]?.name],
  },
])('$section при смене города', ({ load, payload, current }) => {
  it('поздний ответ Самары не заменяет Тольятти', async () => {
    const finish = pending();
    const first = load(samara);
    changeCity(togliatti);
    request.mockResolvedValueOnce(payload('новые'));
    await load(togliatti);
    const expected = current();
    expect(expected[0]).toBe(togliatti);
    finish(payload('старые'));
    await first;
    expect(current()).toEqual(expected);
  });

  it('при возврате в Самару старый запрос не очищает новый, повторный вызов не дублирует его', async () => {
    const finishA = pending();
    const first = load(samara);
    changeCity(togliatti);
    const finishB = pending();
    const second = load(togliatti);
    changeCity(samara);
    const finishNew = pending();
    const third = load(samara);
    finishA(payload('первый'));
    await first;
    const duplicate = load(samara);
    finishNew(payload('новый'));
    await Promise.all([third, duplicate]);
    finishB(payload('второй'));
    await second;
    expect(await duplicate).toEqual(await third);
    expect(current()[0]).toBe(samara);
    for (const name of current().slice(1)) expect(name).toBe('новый');
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('возврат к свежим данным из памяти отменяет ожидающий ответ другого города', async () => {
    request.mockResolvedValueOnce(payload('первый'));
    await load(samara);
    changeCity(togliatti);
    const finish = pending();
    const delayed = load(togliatti);
    changeCity(samara);
    await load(samara);
    finish(payload('второй'));
    await delayed;
    expect(current().slice(0, 2)).toEqual([samara, 'первый']);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('игнорирует ответ после смены города до первого запроса новой страницы', async () => {
    const finish = pending();
    const delayed = load(samara);
    changeCity(togliatti);
    finish(payload('старые'));
    await delayed;
    expect(current()[0]).toBe('');
  });

  it('при сетевом сбое сохраняет данные текущего города', async () => {
    request.mockResolvedValueOnce(payload('в наличии'));
    const previous = await load(samara);
    useHomeStore.setState({ bannersLoadedAt: 0, itemsCatLoadedAt: 0 });
    request.mockRejectedValueOnce(new Error('offline'));
    expect(await load(samara)).toEqual(previous);
    expect(request).toHaveBeenCalledTimes(2);
  });
});

it('при сбое не возвращает данные соседнего города', async () => {
  request
    .mockResolvedValueOnce({ main_cat: [{ id: 1 }], items: [{ id: 2 }] })
    .mockResolvedValueOnce({ banners: [{ id: 3 }] });
  await home().getItemsCat('home', samara);
  await home().getBanners('home', samara);
  changeCity(togliatti);
  request.mockResolvedValue({ st: false, transport_error: true });
  expect(await home().getItemsCat('home', togliatti)).toEqual({
    category: [],
    items: [],
  });
  expect(await home().getBanners('home', togliatti)).toEqual([]);
  expect(home()).toMatchObject({
    category: [],
    CatsItems: [],
    CatsItemsCopy: [],
    bannerList: [],
  });
});

it('каталог из SSR нового города используется даже при меньшем числе категорий', async () => {
  request.mockResolvedValueOnce({
    main_cat: [{ id: 1 }],
    items: [{ id: 5 }, { id: 6 }],
  });
  await home().getItemsCat('home', samara);
  changeCity(togliatti);
  const seed = home().seedItemsCatFromPage(
    [{ id: 5 }],
    [{ id: 11, cat_id: 5, weight: 150 }],
    togliatti
  );
  request.mockResolvedValueOnce({ st: false });
  expect(seed.items).toMatchObject([{ items: [{ id: 11 }] }]);
  expect(await home().getItemsCat('home', togliatti)).toEqual(seed);
  expect(home().itemsCatCity).toBe(togliatti);
});

it('после возврата поздний ответ не подменяет запись текущего города в локальном кэше', async () => {
  const finish = pending();
  const stale = home().getItemsCat('home', samara);
  changeCity(togliatti);
  request.mockResolvedValueOnce({ main_cat: [{ id: 1 }], items: [{ id: 2 }] });
  await home().getItemsCat('home', togliatti);
  changeCity(samara);
  request.mockResolvedValueOnce({ main_cat: [{ id: 3 }], items: [{ id: 4 }] });
  const expected = await home().getItemsCat('home', samara);
  finish({ main_cat: [{ id: 5 }], items: [{ id: 6 }] });
  await stale;
  useHomeStore.setState(useHomeStore.getInitialState(), true);
  request.mockResolvedValueOnce({ st: false });
  expect(await home().getItemsCat('home', samara)).toEqual(expected);
  expect(home().itemsCatSource).toBe('cache');
});

it('не принимает баннеры старого аккаунта и не отдаёт их гостю при ошибке', async () => {
  storage.set('token', 'first');
  const finish = pending();
  const first = home().getBanners('home', samara);
  storage.set('token', 'second');
  request.mockResolvedValueOnce({ banners: [{ id: 2 }] });
  await home().getBanners('home', samara);
  finish({ banners: [{ id: 1 }] });
  await first;
  expect(home().bannerList).toEqual([{ id: 2 }]);
  storage.delete('token');
  request.mockResolvedValueOnce({ st: false });
  expect(await home().getBanners('home', samara)).toEqual([]);
  expect(home().bannerList).toEqual([]);
});

it('выбранные условия фильтра сразу меняют выдачу и сбрасываются повторным кликом', () => {
  const items = [
    { name: 'Пицца', tags: [7] },
    { name: 'Ролл', is_hit: 1 },
  ];
  const visible = () =>
    items
      .filter((item) => isHomeCatalogItemVisible(item, home()))
      .map((item) => item.name);
  home().setAllTags([{ id: 7, name: 'Сыр' }]);
  home().filterItems(7);
  expect(visible()).toEqual(['Пицца']);
  home().filterItemsBadge(1);
  expect(visible()).toEqual(['Ролл']);
  home().filterText({ target: { value: 'пиц' } });
  expect(visible()).toEqual(['Пицца']);
  home().filterItems(7);
  home().filterItems(7);
  expect(visible()).toEqual(['Пицца', 'Ролл']);
  expect(request).not.toHaveBeenCalled();
});

it('состав обычной акции берётся из каталога текущего города без дополнительной загрузки', () => {
  const banner = { item: [{ item_id: 11 }] };
  const current = [{ id: 11, name: 'Пицца', price: 659 }];
  useCartStore.setState({ allItems: [{ id: 11, price: 679 }] });
  expect(getPromotionItems(banner, current, [])).toEqual(current);
  useCartStore.setState({ allItems: current });
  home().setActiveBanner(true, banner);
  expect(home().openBannerItems).toEqual(current);
  expect(banner.item).toEqual([{ item_id: 11 }]);
  expect(request).not.toHaveBeenCalled();
});

describe('цена в баннере меню и на странице акции', () => {
  it.each([
    [2, 0, 0],
    [2, 99, 99],
    [2, undefined, 659],
    [3, 0, 0],
    [3, 100, 100],
    [3, undefined, 659],
  ] as const)('акция %i, цена %s → %i ₽', (action, price, expected) => {
    const products = [
      { id: 11, name: 'Пепперони', img_app: 'pizza', price: 659 },
    ];
    useCartStore.setState({ allItems: products });
    const banner: Banner = {
      info:
        action === 2
          ? { promo_action: 2, items_add: [{ item_id: '11', price }] }
          : { promo_action: 3, items_on_price: [{ id: '11', price }] },
    };
    const original = structuredClone(banner);
    home().setActiveBanner(true, banner);
    expect(home().openBannerItems).toMatchObject([
      { price: expected, img_app: 'pizza' },
    ]);
    const opened = home().banner;
    if (!opened) throw new Error('Баннер не открылся');
    expect(getPromotionItems(opened, products, [])).toEqual(
      getPromotionItems(banner, products, [])
    );
    expect(banner).toEqual(original);
  });
});
