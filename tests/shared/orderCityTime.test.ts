import { describe, expect, it } from 'vitest';
import {
  isOrderCutoffReached,
  orderCityTime,
} from '../../site/shared/lib/orderCityTime';

describe('заказы в Самаре и Тольятти', () => {
  it.each([
    '2026-12-31T20:00:00Z',
    '2026-12-31T12:00:00-08:00',
    '2027-01-01T05:00:00+09:00',
  ])(
    'определяет полночь и новый год независимо от зоны устройства, %s',
    (instant) => {
      expect(orderCityTime(new Date(instant))).toEqual({
        date: '2027-01-01',
        tomorrow: '2027-01-02',
        time: '00:00:00',
        hours: 0,
        minutes: 0,
      });
    }
  );

  it.each([
    ['2026-12-31T17:34:59Z', false],
    ['2026-12-31T17:35:00Z', true],
    ['2026-12-31T19:59:59Z', true],
    ['2026-12-31T20:00:00Z', true],
  ] as const)(
    'проверяет порог 21:35 на выбранную дату в %s',
    (instant, closed) => {
      const city = orderCityTime(new Date(instant));
      expect(isOrderCutoffReached('2026-12-31', city)).toBe(closed);
      expect(isOrderCutoffReached('2027-01-01', city)).toBe(false);
    }
  );
});
