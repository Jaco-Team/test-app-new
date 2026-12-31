import { afterEach, expect, it, vi } from 'vitest';
import { useCartStore, useCitiesStore } from '@/site/entities/session';

vi.mock('@/site/shared/api/client', () => ({ api: vi.fn() }));
vi.mock('@/site/shared/analytics/createMetrikaTracker', () => ({
  default: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original()),
  persist: (initializer: unknown) => initializer,
}));

afterEach(() => {
  useCartStore.setState(useCartStore.getInitialState());
  useCitiesStore.setState(useCitiesStore.getInitialState());
  vi.unstubAllGlobals();
});

it('отправляет цель в основной и городской счётчики один раз на каждое открытие окна соусов и приборов', () => {
  const ym = vi.fn();
  vi.stubGlobal('window', { ym });
  useCitiesStore.setState({ thisCity: 'samara' });
  const { setDopsForm } = useCartStore.getState();
  const expectedCalls = [
    [47085879, 'reachGoal', 'cart_modal_add_sauces', undefined],
    [100325084, 'reachGoal', 'cart_modal_add_sauces', undefined],
  ];

  setDopsForm(false);
  expect(ym).not.toHaveBeenCalled();

  setDopsForm(true);
  expect(ym.mock.calls).toEqual(expectedCalls);
  ym.mockClear();

  setDopsForm(true);
  setDopsForm(false);
  expect(ym).not.toHaveBeenCalled();

  setDopsForm(true);
  expect(ym.mock.calls).toEqual(expectedCalls);
});
