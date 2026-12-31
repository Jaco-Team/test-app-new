import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HolidayHours from '@/site/widgets/header/ui/HolidayHours';

function renderAt(time: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(time));
  return renderToStaticMarkup(createElement(HolidayHours));
}

describe('Праздничный график в шапке', () => {
  afterEach(() => vi.useRealTimers());

  it('показывает три даты и часы работы до конца 1 января в Самаре и Тольятти', () => {
    const html = renderAt('2027-01-01T19:59:59Z');
    expect(html).toContain('Закрыть праздничный график');
    const text = html.replace(/<\/dt>/g, ' ').replace(/<[^>]+>/g, '');
    expect(text).toContain(
      '31 декабря принимаем заказы до 19:00, выдаём до 20:00.'
    );
    expect(text).toContain('1 января — выходной день, заказы не принимаем.');
    expect(text).toContain(
      'Со 2 января работаем в обычном режиме с 10:00 до 21:30'
    );
  });

  it('убирает объявление из HTML с полуночи 2 января по UTC+4', () => {
    expect(renderAt('2027-01-01T20:00:00Z')).toBe('');
  });
});
