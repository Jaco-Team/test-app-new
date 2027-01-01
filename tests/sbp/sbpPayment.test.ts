import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingSbpOrder,
  getPendingSbpOrder,
  isSbpEnabled,
  savePendingSbpOrder,
  sbpConfirmationUrl,
} from '@/site/shared/lib/sbpPayment';

const legacyPayment = { retryToken: 'signed' };

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

describe('СБП на фронтенде', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: storage(),
      sessionStorage: storage(),
    });
    vi.stubEnv('NEXT_PUBLIC_SBP_ENABLED', 'false');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('остаётся скрытой, пока флаг не включён при сборке', () => {
    expect(isSbpEnabled()).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_SBP_ENABLED', 'true');
    expect(isSbpEnabled()).toBe(true);
  });

  it('разрешает только HTTPS-ссылку ЮKassa для оплаты СБП', () => {
    const paymentUrl =
      'https://yoomoney.ru/payments/external/confirmation?orderId=123';
    expect(sbpConfirmationUrl(paymentUrl)).toBe(paymentUrl);
    expect(sbpConfirmationUrl('https://checkout.yookassa.ru/pay/123')).toBe(
      'https://checkout.yookassa.ru/pay/123'
    );
    expect(sbpConfirmationUrl('http://yoomoney.ru/pay/123')).toBeNull();
    expect(
      sbpConfirmationUrl('https://yoomoney.ru.evil.example/pay/123')
    ).toBeNull();
    expect(sbpConfirmationUrl('javascript:alert(1)')).toBeNull();
  });

  it('сохраняет тот же заказ для оплаты после закрытия или перезагрузки', () => {
    savePendingSbpOrder({
      orderId: 123,
      pointId: 5,
      city: 'samara',
      ...legacyPayment,
    });
    expect(getPendingSbpOrder()).toMatchObject({
      orderId: 123,
      pointId: 5,
      city: 'samara',
    });
    expect(getPendingSbpOrder()).not.toHaveProperty('retryToken');
    expect(window.localStorage.getItem('jaco_pending_sbp_order')).toBeNull();
    clearPendingSbpOrder();
    expect(getPendingSbpOrder()).toBeNull();
  });

  it('удаляет устаревшую или повреждённую попытку', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-23T10:00:00Z'));
    savePendingSbpOrder({
      orderId: 123,
      pointId: 5,
      city: 'samara',
      ...legacyPayment,
    });
    vi.advanceTimersByTime(16 * 60 * 1000);
    expect(getPendingSbpOrder()).toBeNull();
    window.localStorage.setItem('jaco_pending_sbp_order', '{broken');
    expect(getPendingSbpOrder()).toBeNull();
  });

  it('при возврате выбирает заказ своей вкладки раньше старой общей записи', () => {
    const saved = savePendingSbpOrder({
      orderId: 123,
      pointId: 5,
      city: 'samara',
    });
    expect(saved).not.toBeNull();
    window.localStorage.setItem(
      'jaco_pending_sbp_order',
      JSON.stringify({ ...saved, orderId: 456, ...legacyPayment })
    );
    expect(getPendingSbpOrder()).toEqual(saved);
    expect(window.localStorage.getItem('jaco_pending_sbp_order')).toBeNull();
  });

  it.each([
    { orderId: -1 },
    { pointId: 0 },
    { createdAt: Number.MAX_SAFE_INTEGER },
  ])('не восстанавливает повреждённую старую запись %j', (invalid) => {
    window.localStorage.setItem(
      'jaco_pending_sbp_order',
      JSON.stringify({
        orderId: 123,
        pointId: 5,
        city: 'samara',
        createdAt: Date.now(),
        ...invalid,
      })
    );
    expect(getPendingSbpOrder()).toBeNull();
  });

  it('не ломает оформление при недоступном localStorage', () => {
    const fallback = storage();
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('blocked');
      },
      sessionStorage: fallback,
    });
    expect(
      savePendingSbpOrder({
        orderId: 123,
        pointId: 5,
        city: 'samara',
        ...legacyPayment,
      })
    ).toMatchObject({ orderId: 123 });
    expect(getPendingSbpOrder()?.orderId).toBe(123);
  });
});
