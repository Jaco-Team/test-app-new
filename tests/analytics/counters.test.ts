import { withOrderEventLock } from '@/site/shared/analytics/orderEvent';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPurchasePayload,
  hitAll,
  reachGoal,
  reachGoalSplit,
  trackPurchase,
} from '@/site/shared/analytics/metrika';
import { setMetrikaCityProvider } from '@/site/shared/analytics/metrikaCity';
import createMetrikaTracker from '@/site/shared/analytics/createMetrikaTracker';
import { trackUmami } from '@/site/shared/analytics/umami';

function browser(city: string) {
  const values = new Map<string, string>();
  const ym = vi.fn();
  const track = vi.fn();
  const tgp = vi.fn();
  const script = new EventTarget();
  const timeout = vi.fn<(cb: () => void, delay: number) => void>();
  const origin = 'https://jacofood.ru';
  vi.stubGlobal('document', {
    title: 'Меню',
    cookie: '',
    querySelector: () => script,
  });
  vi.stubGlobal('window', {
    location: { origin, href: origin + '/' + city },
    ym,
    tgp,
    _tmr: [],
    umami: { track },
    dataLayer: [],
    setTimeout: timeout,
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  setMetrikaCityProvider(() => city);
  return { ym, track, tgp, script, timeout };
}

afterEach(() => {
  vi.unstubAllEnvs();
  setMetrikaCityProvider(() => null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('счётчики сайта', () => {
  it.each([
    '/samara/only_pay_page',
    '/feedback/stars/private',
    '/feedback/emoji/private',
  ])('не передаёт визиты и цели %s даже при загруженных счётчиках', (path) => {
    const { ym, track, tgp } = browser('samara');
    expect(hitAll(path + '?token=private')).toBe(false);
    window.location.pathname = path;
    reachGoal('open_card');
    reachGoalSplit('add_to_cart');
    createMetrikaTracker('samara')('true_pay_online_order', { price: 789 });
    expect(
      trackPurchase(
        buildPurchasePayload({ order: { order_id: 42, sum_order: 789 } })
      )
    ).toBe(false);
    expect(ym).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(tgp).not.toHaveBeenCalled();
    expect(window._tmr).toEqual([]);
    expect(window.dataLayer).toEqual([]);
  });

  it.each([
    { city: 'samara', counter: 100325084, vk: 3621394 },
    { city: 'togliatti', counter: 100601350, vk: 3637103 },
  ])(
    'фиксирует онлайн-покупку один раз в каждом канале, $city',
    ({ city, counter, vk }) => {
      const { ym, track } = browser(city);
      const purchase = buildPurchasePayload({
        order: {
          point_id: 7,
          order_id: 42,
          sum_order: '2 113,00',
          promo_name: ' МАМБО ',
        },
        items: [
          { id: 135, name: 'Пепперони', price: '626', count: '1' },
          { id: 172, name: 'Атлантида сет', price: 1487, count: 1 },
        ],
      });
      createMetrikaTracker(city)('true_pay_online_order', { price: 2113 });
      expect(trackPurchase(purchase)).toBe(true);
      expect(trackPurchase(purchase)).toBe(false);
      expect(window._tmr).toEqual([
        expect.objectContaining({
          type: 'reachGoal',
          goal: 'zakaz_oplata',
          id: vk,
        }),
      ]);
      expect(ym.mock.calls.map((args) => args.slice(0, 3))).toEqual([
        [47085879, 'reachGoal', 'purchase'],
        [counter, 'reachGoal', 'purchase'],
      ]);
      const params = {
        order_id: '42',
        point_id: 7,
        revenue: 2113,
        coupon: 'МАМБО',
      };
      expect(track).toHaveBeenCalledExactlyOnceWith(
        'purchase',
        expect.objectContaining(params)
      );
      expect(ym.mock.calls[0][3]).toMatchObject(params);
      expect(window.dataLayer).toMatchObject([
        {
          ecommerce: {
            currencyCode: 'RUB',
            purchase: {
              actionField: { coupon: 'МАМБО', id: '42', revenue: 2113 },
              products: [
                { id: '135', price: 626, quantity: 1 },
                { id: '172', price: 1487, quantity: 1 },
              ],
            },
          },
        },
      ]);
      // Возврат через минуту, когда callback Метрики так и не пришёл.
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
      expect(trackPurchase(purchase)).toBe(false);
    }
  );

  it('при переходе берёт город из адреса и очищает обе ссылки', () => {
    const { ym } = browser('togliatti');
    hitAll('/samara?utm_source=vk&token=private#private', {
      referer: 'https://jacofood.ru/feedback/stars/private?code=private',
    });
    expect(ym.mock.calls.map((args) => args[0])).toEqual([47085879, 100325084]);
    for (const args of ym.mock.calls) {
      expect(args.slice(1)).toEqual([
        'hit',
        'https://jacofood.ru/samara?utm_source=vk',
        { title: 'Меню', referer: 'https://jacofood.ru/feedback/stars' },
      ]);
    }
  });

  it('сохраняет город события до загрузки Метрики', () => {
    const { ym, timeout } = browser('samara');
    window.ym = undefined;
    reachGoal('open_card');
    setMetrikaCityProvider(() => 'togliatti');
    window.ym = ym;
    timeout.mock.calls[0][0]();
    expect(ym.mock.calls.map((args) => args[0])).toEqual([47085879, 100325084]);
  });

  it('отправляет раннее событие после загрузки Umami без повторов', () => {
    const { track, script } = browser('samara');
    window.umami = undefined;
    trackUmami('product_add', {
      item_id: 135,
      phone: 'private',
      password: 'private',
    });
    window.umami = { track };
    script.dispatchEvent(new Event('load'));
    script.dispatchEvent(new Event('load'));
    expect(track).toHaveBeenCalledExactlyOnceWith('product_add', {
      item_id: 135,
    });
  });

  it('ошибка Telegram и главного счётчика не прерывает остальные отправки', () => {
    vi.stubEnv('NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID', 'test-add');
    const { ym, track, tgp } = browser('samara');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fail = () => {
      throw new Error('SDK');
    };
    tgp.mockImplementationOnce(fail);
    ym.mockImplementationOnce(fail);
    reachGoalSplit('add_to_cart', { item_id: 135 }, { city: 'Самара' });
    expect(tgp).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledExactlyOnceWith('add_to_cart', {
      item_id: 135,
    });
    expect(ym).toHaveBeenCalledWith(100325084, 'reachGoal', 'add_to_cart', {
      city: 'Самара',
    });
  });

  it.each([
    ['test-add', 'test-purchase', ['test-add', 'test-purchase']],
    ['', 'test-purchase', ['test-purchase']],
    ['test-add', '', ['test-add']],
    [' test-add ', 'invalid/id', []],
    ['a'.repeat(129), 'test-purchase', ['test-purchase']],
    ['', '', []],
    ['same', ' same ', []],
  ] as const)(
    'разделяет цели Telegram «%s» и «%s»',
    (add, purchase, events) => {
      vi.stubEnv('NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID', add);
      vi.stubEnv('NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID', purchase);
      const { tgp, track } = browser('samara');
      reachGoalSplit('add_to_cart');
      reachGoalSplit('remove_from_cart');
      const payload = buildPurchasePayload({
        order: { point_id: 3, order_id: 45 },
      });
      expect(trackPurchase(payload)).toBe(true);
      expect(trackPurchase(payload)).toBe(false);
      expect(tgp.mock.calls).toEqual(events.map((id) => ['event', id]));
      expect(track.mock.calls.map(([event]) => event)).toEqual([
        'add_to_cart',
        'remove_from_cart',
        'purchase',
      ]);
    }
  );

  it.each(['pending', 'sent'])(
    'сохраняет отметку старой версии %s при возврате из банка',
    (status) => {
      const { track, ym, tgp } = browser('samara');
      vi.stubEnv('NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID', 'test-purchase');
      window.localStorage.setItem(
        'ym_purchase_3:45',
        JSON.stringify({ status, ts: Date.now() })
      );
      expect(
        trackPurchase(
          buildPurchasePayload({ order: { point_id: 3, order_id: 45 } })
        )
      ).toBe(false);
      expect(track).not.toHaveBeenCalled();
      expect(ym).not.toHaveBeenCalled();
      expect(tgp).not.toHaveBeenCalled();
    }
  );

  it('различает совпадающие номера заказов в разных кафе', () => {
    const { track } = browser('samara');
    for (const point of [3, 5]) {
      const payload = buildPurchasePayload({
        order: { point_id: point, order_id: 45 },
      });
      expect(trackPurchase(payload)).toBe(true);
      expect(trackPurchase(payload)).toBe(false);
    }
    expect(track.mock.calls.map(([, data]) => data.point_id)).toEqual([3, 5]);
  });

  it('при запрете хранилищ запоминает заказ до конца жизни страницы', () => {
    const { track } = browser('samara');
    for (const key of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, key, {
        get: () => {
          throw new Error('blocked');
        },
      });
    }
    const payload = buildPurchasePayload({
      order: { point_id: 3, order_id: 45 },
    });
    expect(trackPurchase(payload)).toBe(true);
    expect(trackPurchase(payload)).toBe(false);
    expect(track).toHaveBeenCalledTimes(1);
  });
});

it('сериализует одновременные события покупки двух вкладок по точке и номеру заказа', async () => {
  const { track } = browser('samara');
  let queue = Promise.resolve();
  const request = vi.fn((_name: string, callback: () => boolean) => {
    const next = queue.then(callback);
    queue = next.then(() => {});
    return next;
  });
  Object.assign(window, { navigator: { locks: { request } } });
  const payload = buildPurchasePayload({
    order: { point_id: 7, order_id: 91, sum_order: 599 },
  });
  const confirm = () => withOrderEventLock(7, 91, () => trackPurchase(payload));
  expect(await Promise.all([confirm(), confirm()])).toEqual([true, false]);
  expect(request.mock.calls.map(([key]) => key)).toEqual([
    'jaco-order:7:91',
    'jaco-order:7:91',
  ]);
  expect(track.mock.calls.filter(([name]) => name === 'purchase')).toHaveLength(
    1
  );
});

it('при запрете Web Locks сохраняет проверку отметки и не повторяет сбой отправки', async () => {
  browser('samara');
  const request = vi
    .fn(async (_key: string, run: () => boolean) => run())
    .mockRejectedValueOnce(new Error('Хранилище недоступно'));
  Object.assign(window, { navigator: { locks: { request } } });
  const send = vi.fn(() => true);
  expect(await withOrderEventLock(1, 2, send)).toBe(true);
  send.mockImplementationOnce(() => {
    throw new Error('SDK');
  });
  expect(await withOrderEventLock(1, 2, send)).toBe(false);
  expect(send).toHaveBeenCalledTimes(2);
});
