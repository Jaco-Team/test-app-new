import { findElement, required } from '../shared/required';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import CartRecommendations from '../../site/features/recommendations/ui/cartRecommendations';

const state = vi.hoisted(() => ({
  items: [] as { item_id: number; count: number }[],
  typeOrder: 'pic',
  orderPic: null as { id: number } | null,
  allItems: [] as { id: number; price: number }[],
  getCartRecommendations: vi.fn(),
  addRecommendationToCart: vi.fn(),
  check_max_count: vi.fn((_id: number) => 99),
  minus: vi.fn(),
  trackRecommendationAction: vi.fn(),
}));
vi.mock('@/site/entities/session', () => ({
  useCartStore: (select: (source: typeof state) => unknown) => select(state),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const open = vi.fn();
const issued = {
  rec_uuid: 'opening-1',
  cart_experiment: {
    experiment: 'cart_set_addon_v1',
    variant: 'treatment',
    position: 2,
    item_id: 11,
  },
  recommendations: ['Острый ролл', 'Пицца', 'Морс'].map((name, i) => ({
    name,
    item_id: i + 10,
    price: 99,
  })),
};
const render = (city: string | null = 'togliatti') =>
  act(async () =>
    root.render(
      <StrictMode>
        {city && <CartRecommendations city={city} onOpen={open} />}
      </StrictMode>
    )
  );
const scrollNode = () =>
  host.querySelector<HTMLElement>('.RecommendationModalCardMobileList');
const buttons = (index: number) =>
  required(scrollNode()).children[index].querySelectorAll('button');

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.resetAllMocks();
  state.items = [{ item_id: 8, count: 1 }];
  state.allItems = issued.recommendations.map((item) => ({
    id: item.item_id,
    price: item.price,
  }));
  state.orderPic = { id: 1 };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it.each([375, 768, 1440])(
  'на %i px блокирует добавление на пределе, минус остаётся доступен',
  async (width) => {
    await page.viewport(width, 900);
    state.getCartRecommendations.mockResolvedValue(issued);
    state.check_max_count.mockImplementation((id: number) =>
      id === 10 ? 1 : id === 11 ? 99 : 0
    );
    state.items = [
      { item_id: 10, count: 1 },
      { item_id: 11, count: 99 },
    ];
    await render();
    for (const index of [0, 1]) {
      expect(buttons(index)[2].disabled).toBe(true);
      expect(buttons(index)[1].disabled).toBe(false);
      buttons(index)[2].click();
    }
    expect(buttons(2)[1].disabled).toBe(true);
    buttons(2)[1].click();
    expect(state.addRecommendationToCart).not.toHaveBeenCalled();
    buttons(0)[1].click();
    expect(state.minus).toHaveBeenCalledWith(10);
    state.items = [{ item_id: 11, count: 98 }];
    await render();
    expect(buttons(0)[1].disabled).toBe(false);
    expect(buttons(1)[2].disabled).toBe(false);
    expect(state.getCartRecommendations).toHaveBeenCalledTimes(1);
  }
);

it.each([375, 768, 1440])(
  'на %i px обновляет цену при замене каталога без перезапроса выдачи',
  async (width) => {
    await page.viewport(width, 900);
    state.getCartRecommendations.mockResolvedValue(issued);
    await render();
    expect(buttons(0)[1].textContent).toBe('99 ₽');
    state.allItems = state.allItems.map((item) =>
      item.id === 10 ? { ...item, price: 109 } : item
    );
    await render();
    expect(buttons(0)[1].textContent).toBe('109 ₽');
    expect(state.getCartRecommendations).toHaveBeenCalledOnce();
  }
);

it('сохраняет список, прокрутку, UUID и позицию после добавления и удаления в одном открытии', async () => {
  state.getCartRecommendations.mockResolvedValue(issued);
  await render();
  const rail = required(scrollNode());
  rail.style.cssText = 'display:flex;width:80px;overflow-x:auto';
  for (const card of rail.querySelectorAll<HTMLElement>(':scope > *'))
    card.style.flex = '0 0 120px';
  rail.scrollLeft = 100;
  const offset = rail.scrollLeft;
  expect(offset).toBeGreaterThan(0);
  // Прокрутка намеренно подавляет нажатия на 250 мс.
  await new Promise((resolve) => setTimeout(resolve, 320));
  buttons(1)[1].click();
  const context = {
    city: 'togliatti',
    recUuid: 'opening-1',
    surface: 'cart_upsell',
    position: 2,
    cartExperiment: issued.cart_experiment,
  };
  expect(state.addRecommendationToCart).toHaveBeenCalledExactlyOnceWith(
    issued.recommendations[1],
    context
  );
  state.items = [...state.items, { item_id: 11, count: 1 }];
  await render();
  expect(scrollNode()).toBe(rail);
  expect(rail.scrollLeft).toBe(offset);
  expect(
    findElement(rail.children[1], '.RecommendationModalCardMobileCounterValue')
      .textContent
  ).toBe('1');
  buttons(1)[0].click();
  expect(state.trackRecommendationAction).toHaveBeenCalledExactlyOnceWith({
    ...context,
    itemId: 11,
    action: 'opened',
  });
  buttons(1)[1].click();
  expect(state.minus).toHaveBeenCalledExactlyOnceWith(11);
  state.items = state.items.slice(0, 1);
  await render();
  expect(rail.children[1].getAttribute('data-selected')).toBe('false');
  expect(state.getCartRecommendations).toHaveBeenCalledTimes(1);
  await render(null);
  await render();
  expect(state.getCartRecommendations).toHaveBeenCalledTimes(2);
});

it('показывает выдачу корзины и старой контрольной группе карточки', async () => {
  document.cookie = 'jaco_rec_mode=experiment; path=/';
  document.cookie = 'jaco_rec_experiment=recommendations_v1.control; path=/';
  try {
    state.getCartRecommendations.mockResolvedValue(issued);
    await render();
    expect(required(scrollNode()).children).toHaveLength(3);
    expect(state.getCartRecommendations).toHaveBeenCalledTimes(1);
  } finally {
    document.cookie = 'jaco_rec_mode=; max-age=0; path=/';
    document.cookie = 'jaco_rec_experiment=; max-age=0; path=/';
  }
});

it('поздние ответы другой точки или закрытой корзины не заменяют новую выдачу', async () => {
  type Reply = Pick<typeof issued, 'rec_uuid'> & {
    recommendations: { item_id: number; name: string }[];
  };
  let first!: (response: Reply) => void, second!: (response: Reply) => void;
  state.getCartRecommendations
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          first = resolve;
        })
    )
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          second = resolve;
        })
    )
    .mockResolvedValueOnce(issued);
  await render();
  state.orderPic = { id: 2 };
  await render();
  await render(null);
  await render('samara');
  await act(async () => {
    second({
      rec_uuid: 'old-2',
      recommendations: [{ item_id: 101, name: 'Старая корзина' }],
    });
    first({
      rec_uuid: 'old-1',
      recommendations: [{ item_id: 102, name: 'Старая точка' }],
    });
  });
  expect(state.getCartRecommendations).toHaveBeenCalledTimes(3);
  expect(host.textContent).toContain('Острый ролл');
  expect(host.textContent).not.toContain('Старая');
});

it('пустая корзина, смена лимита и выключение рекомендаций сбрасывают открытие', async () => {
  await page.viewport(820, 900);
  state.getCartRecommendations.mockResolvedValue(issued);
  await render();
  expect(state.getCartRecommendations.mock.lastCall).toEqual(['togliatti', 8]);
  state.items = [];
  await render();
  expect(scrollNode()).toBeNull();
  state.items = [{ item_id: 24, count: 1 }];
  await render();
  expect(state.getCartRecommendations).toHaveBeenCalledTimes(2);
  await page.viewport(360, 800);
  await render();
  expect(state.getCartRecommendations.mock.lastCall).toEqual(['togliatti', 6]);
  document.cookie = 'jaco_rec_mode=off; path=/';
  try {
    await render();
    expect(scrollNode()).toBeNull();
    expect(state.getCartRecommendations).toHaveBeenCalledTimes(3);
  } finally {
    document.cookie = 'jaco_rec_mode=; max-age=0; path=/';
  }
  await render();
  expect(state.getCartRecommendations).toHaveBeenCalledTimes(4);
});
