import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() =>
  vi.fn<(module: string, data: unknown) => Promise<unknown>>()
);
const cookieJar = vi.hoisted(() => new Map<string, string>());
const sentryMocks = vi.hoisted(() => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
}));

vi.mock('js-cookie', () => ({
  default: {
    get: vi.fn((key: string) => cookieJar.get(key)),
    set: vi.fn((key: string, value: string) => cookieJar.set(key, value)),
    remove: vi.fn((key: string) => cookieJar.delete(key)),
  },
}));
vi.mock('../../site/shared/api/client', () => ({
  api,
  apiAddress: vi.fn(),
}));
vi.mock('../../site/shared/analytics/createMetrikaTracker', () => ({
  default: () => vi.fn(),
}));
vi.mock('@sentry/nextjs', () => sentryMocks);
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  setUserIdAll: vi.fn(),
}));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  getClientNetworkContext: vi.fn(() => ({ online: true })),
  isCustomSentryMonitoringEnabled: vi.fn(() => true),
  waitForYMapsReady: vi.fn(() => Promise.resolve(true)),
}));
vi.mock('zustand/middleware', async (importOriginal) => ({
  ...(await importOriginal<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));

import {
  useCartStore,
  useContactStore,
  useProfileStore,
} from '../../site/entities/session';

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  cookieJar.clear();
  vi.stubGlobal('window', {
    innerWidth: 1280,
    localStorage: createMemoryStorage(),
    sessionStorage: createMemoryStorage(),
    ymaps: {
      ready: (cb: () => void) => cb(),
      templateLayoutFactory: {
        createClass: () => 'custom-icon',
      },
    },
  });
  useProfileStore.setState({ saveUserActions: vi.fn() });
});

describe('защита стора корзины и контактов при сетевых сбоях', () => {
  it('не роняет promoCheck и не сохраняет непроверенный промокод при сетевом сбое get_promo', async () => {
    useCartStore.setState({
      items: [
        { item_id: 10, name: 'Ролл', count: 2, one_price: 250, all_price: 500 },
      ],
      allItems: [{ id: 10, name: 'Ролл', price: 250 }],
      allPrice: 500,
      allPriceWithoutPromo: 500,
      promoInfo: null,
      checkPromo: null,
    });
    api.mockResolvedValueOnce({
      st: false,
      text: 'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.',
      transport_error: true,
    });

    const result = await useCartStore
      .getState()
      .getInfoPromo('SPRING', 'samara');

    expect(result.st).toBe(false);
    expect(useCartStore.getState().promoInfo).toBeNull();
    expect(useCartStore.getState().allPrice).toBe(500);
    expect(cookieJar.has('promo_name')).toBe(false);
  });

  it('не падает в promoCheck при неполном объекте limits или ответе без limits', () => {
    useCartStore.setState({
      items: [
        { item_id: 10, name: 'Ролл', count: 1, one_price: 300, all_price: 300 },
      ],
      allItems: [{ id: 10, name: 'Ролл', price: 300 }],
      promoInfo: { st: false, text: 'Ошибка сети' },
    });

    expect(() => useCartStore.getState().promoCheck()).not.toThrow();
    expect(useCartStore.getState().promoCheck()).toMatchObject({ st: false });

    useCartStore.setState({
      promoInfo: {
        status_promo: true,
        promo_action: 1,
        count_action: 1,
        limits: {},
      },
    });
    expect(() => useCartStore.getState().promoCheck()).not.toThrow();
  });

  it('не падает в useContactStore при пустых зонах и не шлёт дубль ошибки карты при transport_error', async () => {
    expect(useContactStore.getState().zones).toEqual([]);
    expect(useContactStore.getState().points_zone).toEqual([]);

    // Воспроизводим повреждённое состояние из старой версии карты.
    Object.assign(useContactStore.getState(), {
      zones: null,
      points_zone: null,
    });

    expect(() => useContactStore.getState().disablePointsZone()).not.toThrow();
    expect(() =>
      useContactStore.getState().changePointClick('Тест')
    ).not.toThrow();
    expect(() =>
      useContactStore.getState().changePointNotHover()
    ).not.toThrow();
    expect(() =>
      useContactStore
        .getState()
        .changePointNotHover({ get: () => ({ getType: () => 'yandex#map' }) })
    ).not.toThrow();
    expect(useContactStore.getState().points_zone).toEqual([]);

    api.mockResolvedValueOnce({ st: false, transport_error: true });
    await useContactStore.getState().getMap('contacts', 'samara');

    api.mockResolvedValueOnce({ st: false, transport_error: true });
    await useCartStore.getState().getMapCart('cart', 'samara');

    expect(sentryMocks.captureMessage).not.toHaveBeenCalled();
  });
});

describe('раскладка карты контактов', () => {
  it.each([320, 667, 668, 768, 800, 801, 990, 991, 1440])(
    'первое кафе выбирается автоматически только на телефоне, ширина %i',
    async (width) => {
      vi.useFakeTimers();
      const previous = useContactStore.getState();
      const choosePointMap = vi.fn();
      try {
        useContactStore.setState({ choosePointMap });
        Object.assign(window, { innerWidth: width });
        api.mockResolvedValueOnce({
          zones: [
            { addr: 'Ленина', xy_center_map: { latitude: 53, longitude: 49 } },
          ],
        });
        await useContactStore.getState().getMap('contacts', 'samara');
        expect(useContactStore.getState().center_map?.zoom).toBe(
          width <= 667 ? 10.6 : 11.5
        );
        await vi.advanceTimersByTimeAsync(320);
        expect(choosePointMap).toHaveBeenCalledTimes(width <= 667 ? 1 : 0);
        if (width <= 667) {
          api.mockResolvedValueOnce({
            zones: [
              {
                addr: 'Победы',
                xy_center_map: { latitude: 53, longitude: 49 },
              },
            ],
          });
          await useContactStore.getState().getMap('contacts', 'samara');
          Object.assign(window, { innerWidth: 668 });
          await vi.advanceTimersByTimeAsync(320);
          expect(choosePointMap).toHaveBeenCalledTimes(1);
        }
      } finally {
        useContactStore.setState(previous, true);
        vi.useRealTimers();
      }
    }
  );
});
