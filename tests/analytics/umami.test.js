import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSENT_COOKIE, serializeCookieConsent } from '../../utils/cookieConsentRecord';

vi.mock('@/components/store.js', () => ({
  useCitiesStore: { getState: () => ({ thisCity: 'samara' }) },
  useHeaderStoreNew: { getState: () => ({ isAuth: 'none' }) },
  useProfileStore: { getState: () => ({}) },
}));
const origin = 'https://jacofood.ru';
const vid = '6F1C2B3A-1111-4222-8333-944455556666';
let api, runtime, consent, scripts, now;

function choose(analytics, advertising) {
  const value = serializeCookieConsent({ analytics, advertising }, consent.getCookieConsent(), ++now);
  document.cookie = CONSENT_COOKIE + '=' + value;
  consent.flushConsentEvents();
}

beforeEach(async () => {
  vi.resetModules();
  now = Date.now();
  vi.useFakeTimers();
  scripts = new Map();
  const storage = new Map();
  vi.stubGlobal('Image', class {});
  vi.stubGlobal('window', {
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, val) => storage.set(key, val) },
    addEventListener: vi.fn(),
    location: { href: origin + '/samara', origin, pathname: '/samara', reload: vi.fn() },
  });
  vi.stubGlobal('document', {
    documentElement: { dataset: { umamiWebsiteId: 'test', ymAnalyticsCounters: '1234' } },
    cookie: '', referrer: '',
    addEventListener: vi.fn(),
    createElement: () => ({ setAttribute: vi.fn() }),
    head: { appendChild: node => scripts.set(node.id, node) },
  });
  consent = await import('../../utils/cookieConsent');
  runtime = await import('../../utils/trackingRuntime');
  api = await import('../../utils/umami');
  api.installUmamiBeforeSend();
  runtime.syncTrackingRuntime();
  consent.subscribeCookieConsent(runtime.syncTrackingRuntime);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('доставка событий после выбора', () => {
  it.each([
    [true, false], [false, true], [true, true], [false, false],
  ])('аналитика %s, реклама %s: независимый выбор получателей', (analytics, advertising) => {
    api.trackUmamiPageView('/samara', '');
    api.trackUmami('product_add', { item_id: 17, city: 'samara', phone: 'private', text: 'private', token: 'private' });
    runtime.topMailGoal('korzina', 'samara', 350, { product_id: 17 });
    window.location.pathname = '/togliatti';
    window.location.href = origin + '/togliatti';
    expect(scripts.size).toBe(0);

    choose(analytics, advertising);
    expect(scripts.has('jaco-umami')).toBe(analytics);
    expect(scripts.has('jaco-topmail')).toBe(advertising);
    const payloads = [];
    window.umami = { track: fn => payloads.push(fn({})) };
    scripts.get('jaco-umami')?.onload();
    scripts.get('jaco-topmail')?.onload();
    consent.flushConsentEvents();
    if (analytics) {
      expect(payloads).toHaveLength(2);
      expect(payloads[0].url).toBe('/samara');
      expect(payloads[1]).toMatchObject({ name: 'product_add', url: '/samara', data: { item_id: 17, city: 'samara' } });
      expect(JSON.stringify(payloads)).not.toContain('private');
    } else expect(payloads).toEqual([]);
    expect(window._tmr?.length || 0).toBe(advertising ? 1 : 0);
  });

  it.each([[true, false], [false, true], [true, true]])(
    'покупка при analytics=%s, advertising=%s до готовности SDK доставляется по одному разу', async (analytics, advertising) => {
      window.location = { ...window.location, href: origin + '/togliatti/cart', pathname: '/togliatti/cart' };
      const metrika = await import('../../utils/metrika');
      const order = { order_id: '123', sum_order: '590' };
      const purchase = metrika.buildPurchasePayload({ order, items: [{ id: 1, name: 'Роллы', price: 590 }] });
      metrika.trackPurchase(purchase);
      metrika.trackPurchase(purchase);
      for (const prefix of ['ym_purchase_1234_', 'umami_purchase_', 'tmr_purchase_', 'telegram_purchase_']) {
        expect(window.localStorage.getItem(prefix + '123')).toBeNull();
      }
      choose(analytics, advertising);
      const ym = vi.fn();
      window.ym = ym;
      window.umami = { track: vi.fn() };
      const telegram = vi.fn();
      if (advertising) window.tgp.run = telegram;
      scripts.get('jaco-metrica')?.onload();
      scripts.get('jaco-umami')?.onload();
      scripts.get('jaco-topmail')?.onload();
      scripts.get('jaco-telegram')?.onload();
      consent.flushConsentEvents();
      const purchaseHits = ym.mock.calls.filter(call => call[1] === 'reachGoal' && call[2] === 'purchase');
      const expectedIds = analytics && advertising ? [47085879, 100601350, 1234] : analytics ? [1234] : [];
      expect(purchaseHits.map(call => call[0])).toEqual(expectedIds);
      for (const id of expectedIds) expect(window['jacoEcommerce' + id]).toHaveLength(1);
      expect(window.umami.track).toHaveBeenCalledTimes(analytics ? 1 : 0);
      expect(window._tmr?.filter(hit => hit.goal === 'zakaz_oplata') || []).toHaveLength(advertising ? 1 : 0);
      expect(telegram).toHaveBeenCalledTimes(advertising ? 1 : 0);
    }
  );

  it.each([[undefined, undefined], ['', undefined], ['неизвестно', undefined], ['0', 0]])(
    'подтверждённая сумма %j сохраняется без подстановки нуля', async (sum, expected) => {
      const metrika = await import('../../utils/metrika');
      const purchase = metrika.buildPurchasePayload({ order: { order_id: 123, sum_order: sum, promo_name: 'private' } });
      metrika.trackPurchase(purchase);
      choose(true, false);
      window.ym = vi.fn();
      const payloads = [];
      window.umami = { track: fn => payloads.push(fn({})) };
      scripts.get('jaco-metrica').onload();
      scripts.get('jaco-umami').onload();
      const action = window.jacoEcommerce1234[0].ecommerce.purchase.actionField;
      for (const data of [purchase.goalParams, payloads[0].data, action]) {
        if (expected === undefined) expect(data).not.toHaveProperty('revenue');
        else expect(data.revenue).toBe(expected);
      }
      expect(JSON.stringify(purchase)).not.toContain('private');
    }
  );

  it('отзыв до загрузки SDK удаляет раннее событие и прекращает передачи', () => {
    api.trackUmami('product_add', { item_id: 42 });
    choose(true, false);
    const script = scripts.get('jaco-umami');
    choose(false, false);
    window.umami = { track: vi.fn() };
    script.onload();
    expect(window.location.reload).toHaveBeenCalledTimes(1);
    expect(window.umami.track).not.toHaveBeenCalled();
    expect(window.__jacoUmamiBeforeSend('event', { url: '/samara' })).toBe(false);
  });

  it('при сохранённом выборе SDK начинает загрузку на первом просмотре', () => {
    choose(true, false);
    api.trackUmamiPageView('/samara', '');
    window.umami = { track: vi.fn() };
    scripts.get('jaco-umami').onload();
    expect(window.umami.track).toHaveBeenCalledTimes(1);
    expect(scripts.get('jaco-umami').setAttribute).toHaveBeenCalledWith('data-auto-track', 'false');
  });
});

describe('очистка данных до записи и перед отправкой', () => {
  it('пропускает разрешённые скаляры и ограничивает длину строк', () => {
    const result = api.umamiEventData({ item_id: 123, is_set: true, city: 'x'.repeat(300), phone: 'private',
      text: 'private', arbitrary: 'private', price: Number.NaN, category: { name: 'private' } });
    expect(result).toEqual({ item_id: 123, is_set: true, city: 'x'.repeat(200) });
    expect(api.umamiEventData(null)).toBeUndefined();
  });

  it('переход из обычного документа к оплате и приватной ссылке делает полную навигацию', () => {
    const hooks = new Map();
    const router = {
      events: { on: (name, fn) => hooks.set(name, fn), off: vi.fn(), emit: vi.fn() },
      beforePopState: vi.fn(),
    };
    window.location.assign = vi.fn();
    window.location.replace = vi.fn();
    document.removeEventListener = vi.fn();
    const dispose = runtime.installPrivateRouteGuard(router);
    hooks.get('beforeHistoryChange')('/samara/cart', {});
    expect(window.location.assign).not.toHaveBeenCalled();
    const payment = '/samara/only_pay_page?token=test-token';
    expect(() => hooks.get('beforeHistoryChange')(payment, {})).toThrow('Переход в отдельный документ');
    expect(window.location.assign).toHaveBeenCalledWith(payment);
    const onPop = router.beforePopState.mock.calls[0][0];
    expect(onPop({ as: '/feedback/stars/test' })).toBe(false);
    expect(window.location.replace).toHaveBeenCalledWith('/feedback/stars/test');
    expect(onPop({ as: '/samara' })).toBe(true);
    dispose();
  });

  it('не использует старые vid/sid для заказа при отсутствии разрешения', () => {
    document.cookie = 'vid=' + vid;
    expect(api.getVisitIds()).toEqual({});
    choose(true, false);
    document.cookie += '; vid=' + vid + '; sid=%E0%A4%A';
    expect(api.getVisitIds()).toEqual({ vid: vid.toLowerCase() });
    expect(window.__jacoUmamiBeforeSend('event', {
      url: '/samara?utm_source=private#private', referrer: 'https://ya.ru/?phone=private',
    })).toEqual({ url: '/samara', referrer: 'https://ya.ru', id: vid.toLowerCase() });
  });

  it.each(['/feedback/stars/private', '/feedback/emoji/private', '/samara/only_pay_page?token=private', '/yaauth'])(
    'защищённая страница %s не подключает SDK и не передаёт URL', path => {
      window.location.href = origin + path;
      choose(true, true);
      api.trackUmami('view');
      expect(scripts.size).toBe(0);
      expect(window.__jacoUmamiBeforeSend('event', { url: path })).toBe(false);
      choose(true, false);
      expect(window.location.reload).not.toHaveBeenCalled();
    }
  );
});
