import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSENT_COOKIE, CONSENT_SECONDS, parseCookieConsent, serializeCookieConsent } from '../../utils/cookieConsentRecord';
import { confirmedMailingConsent } from '../../utils/mailingConsent';

let cookies;
let cookieJar;
let dom;
let win;
let channel;
const none = { analytics: false, advertising: false };
const analytics = { analytics: true, advertising: false };
const ads = { analytics: false, advertising: true };
const both = { analytics: true, advertising: true };

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  cookieJar = new Map();
  dom = new EventTarget();
  Object.defineProperty(dom, 'cookie', {
    get: () => [...cookieJar].map(([k, v]) => k + '=' + v).join('; '),
    set(value) {
      const [key, val] = value.split(';')[0].split('=');
      if (value.includes('Max-Age=0;')) cookieJar.delete(key);
      else cookieJar.set(key, val);
    },
  });
  win = Object.assign(new EventTarget(), {
    location: new URL('https://jacofood.ru'), fetch: vi.fn().mockResolvedValue({ ok: true }),
    BroadcastChannel: class { constructor() { channel = this; } postMessage() {} },
  });
  vi.stubGlobal('document', dom);
  vi.stubGlobal('window', win);
  cookies = await import('../../utils/cookieConsent');
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('очередь событий вкладки', () => {
  it.each([none, analytics, ads, both])('разрешает только соответствующих получателей: %o', choice => {
    const deliveries = [];
    for (const kind of ['analytics', 'advertising', ['analytics', 'advertising']]) {
      cookies.queueConsentEvent(kind, () => deliveries.push(kind));
    }
    expect(deliveries).toEqual([]);
    expect(cookieJar.size).toBe(0);
    expect(win.fetch).not.toHaveBeenCalled();
    expect(cookies.saveCookieConsent(choice)).toBe(true);
    const expected = [];
    if (choice.analytics) expected.push('analytics');
    if (choice.advertising) expected.push('advertising');
    if (choice.analytics && choice.advertising) expected.push(['analytics', 'advertising']);
    expect(deliveries).toEqual(expected);
    cookies.saveCookieConsent(both);
    cookies.flushConsentEvents();
    expect(deliveries).toEqual(expected);
  });
  it('применяет сохранённый выбор до загрузки профиля и пропускает рекламу', () => {
    cookieJar.set(CONSENT_COOKIE, serializeCookieConsent(analytics));
    const sent = vi.fn();
    cookies.queueConsentEvent('advertising', () => sent('реклама'));
    cookies.queueConsentEvent('analytics', () => sent('страница'));
    expect(sent.mock.calls).toEqual([['страница']]);
    expect(win.fetch).not.toHaveBeenCalled();
  });
  it('при отзыве очищает только хранилище запрещённой категории', () => {
    const data = new Map(['basket', 'token_tmp', '_ym_uid', 'umami_purchase_42', 'tmr_purchase_42', 'telegram_purchase_42'].map(key => [key, '1']));
    win.localStorage = {
      get length() { return data.size; },
      key: index => [...data.keys()][index],
      removeItem: key => data.delete(key),
    };
    cookieJar.set(CONSENT_COOKIE, serializeCookieConsent(both));
    cookies.saveCookieConsent(ads);
    expect([...data.keys()]).toEqual(['basket', 'tmr_purchase_42', 'telegram_purchase_42']);
    cookies.saveCookieConsent(none);
    expect([...data.keys()]).toEqual(['basket']);
    expect(win.fetch).toHaveBeenCalledWith('/api/cookie-consent/cleanup', expect.objectContaining({ method: 'POST' }));
  });
  it('сохраняет порядок для каждого SDK, пока другой получатель не готов', () => {
    const sent = [];
    let ready = false;
    cookies.queueConsentEvent('analytics', () => ready ? sent.push(1) : false, 'метрика');
    cookies.queueConsentEvent('analytics', () => sent.push(2), 'метрика');
    cookies.queueConsentEvent('analytics', () => sent.push(3), 'umami');
    cookies.saveCookieConsent(analytics);
    expect(sent).toEqual([3]);
    ready = true;
    cookies.flushConsentEvents();
    cookies.flushConsentEvents();
    expect(sent).toEqual([3, 1, 2]);
  });
  it('очищает неотправленное при отзыве из другой вкладки, даже если разрешение вернули', () => {
    cookies.saveCookieConsent(analytics);
    let ready = false;
    const sent = vi.fn();
    cookies.queueConsentEvent('analytics', () => ready ? sent() : false);
    vi.advanceTimersByTime(10);
    const refusal = serializeCookieConsent(none, cookies.getCookieConsent());
    cookieJar.set(CONSENT_COOKIE, refusal);
    vi.advanceTimersByTime(10);
    cookieJar.set(CONSENT_COOKIE, serializeCookieConsent(analytics, parseCookieConsent(refusal)));
    ready = true;
    channel.onmessage();
    expect(sent).not.toHaveBeenCalled();
  });
  it('пропускает события в период отказа и очищает старое при истечении срока', () => {
    cookies.saveCookieConsent(none);
    const sent = vi.fn();
    cookies.queueConsentEvent('analytics', sent);
    cookies.saveCookieConsent(analytics);
    expect(sent).not.toHaveBeenCalled();
    let ready = false;
    cookies.queueConsentEvent('analytics', () => ready ? sent() : false);
    vi.setSystemTime(Date.now() + CONSENT_SECONDS * 1000 + 60000);
    cookies.flushConsentEvents();
    ready = true;
    cookies.saveCookieConsent(analytics);
    expect(sent).not.toHaveBeenCalled();
  });
});

it('старый флаг и некорректные разрешения требуют повторного выбора', () => {
  for (const invalid of ['true', '', '1~NaN~11~0~0', '1~42~xx~0~0', 'nonsense']) {
    expect(parseCookieConsent(invalid)).toBeNull();
  }
});
it('принимает серверное согласие, сохраняя более свежую ревизию при запоздалом ответе', () => {
  const revoked = { enabled: false, revision: 3, document_version: 'v2' };
  expect(confirmedMailingConsent(revoked, { ...revoked, revision: 2, enabled: true })).toBe(revoked);
  expect(confirmedMailingConsent(null, { spam: 1 })).toBeNull();
  expect(confirmedMailingConsent(null, revoked)).toBe(revoked);
});
