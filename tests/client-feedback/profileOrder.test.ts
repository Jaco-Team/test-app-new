import { describe, expect, it } from 'vitest';
import { detailView, historyRow } from '@/site/widgets/order/model/orderView';
import { isOrderReviewEligible } from '@/site/features/order-review/api/clientFeedbackEligibility';

const now = new Date('2026-12-31T15:00:00+04:00');
const order = {
  order_id: 501,
  point_id: 8,
  type_order_: '1',
  status_order: '2',
  this_status_order: 'готовится',
  city_name: 'Самара',
  street: 'улица Мира',
  home: '10',
  kv: '5',
  max_time_order: '16:00',
  is_delete: '0',
  sum_order: '759',
  sum_div: '100',
  types: { type1: '1', type2: '0', type3: '-1', type4: '-1' },
  feedback: { available: true },
};
const order_items = [{ name: 'Ролл', count: 2, price: 659 }];

describe('заказы в личном кабинете', () => {
  it.each([true, false])(
    'сравнивает срок предзаказа по дате выдачи в городе, mobile=%s',
    (mobile) => {
      const preorder = {
        ...order,
        is_preorder: '1',
        time_order: '2027-01-01 10:00:00',
        date_time_order: '2026-12-31 16:00:00',
        date_time_order_new: '31 декабря 16:00',
        max_time_order: '1 янв c 10:00 до  10:30',
        max_time_order_time: '10:30',
      };
      const status = (at: string) =>
        detailView({ order: preorder }, mobile, new Date(at))?.status;
      expect(status('2026-12-31T19:30:00+04:00')).toBe(
        'Доставим 1 янв c 10:00 до  10:30'
      );
      expect(status('2027-01-01T06:30:00Z')).not.toContain('задерживается');
      expect(status('2027-01-01T06:30:01Z')).toContain('задерживается');
      expect(status('2027-01-01T20:01:00Z')).toContain('задерживается');
    }
  );

  it('поддерживает краткую запись предзаказа на завтра и не угадывает пропущенную дату', () => {
    const preorder = { ...order, is_preorder: 1, max_time_order: '10:00' };
    const at = new Date('2026-05-15T19:30:00+04:00');
    expect(
      detailView(
        { order: { ...preorder, date_time_order_new: '16.05.2026 10:00' } },
        true,
        at
      )?.status
    ).toBe('Доставим 10:00');
    expect(detailView({ order: preorder }, true, at)?.status).toBe(
      'Доставим 10:00'
    );
    expect(
      detailView({ order: { ...preorder, date: '2026-05-14' } }, true, at)
        ?.status
    ).toContain('задерживается');
  });

  it('учитывает переход через полночь в сроке обычного заказа и предзаказа', () => {
    const ordinary = {
      ...order,
      date_time_order: '2026-12-31 23:45:00',
      max_time_order: '00:15',
    };
    const preorder = {
      ...order,
      type_order_: 2,
      is_preorder: 1,
      time_order: '2026-12-31 23:45:00',
      max_time_order: 'с 23:45 до 00:15',
    };
    for (const item of [ordinary, preorder]) {
      expect(
        detailView({ order: item }, false, new Date('2026-12-31T19:55:00Z'))
          ?.status
      ).not.toContain('задерживается');
      expect(
        detailView({ order: item }, false, new Date('2026-12-31T20:00:00Z'))
          ?.status
      ).not.toContain('задерживается');
      expect(
        detailView({ order: item }, false, new Date('2026-12-31T20:16:00Z'))
          ?.status
      ).toContain('задерживается');
    }
  });

  it('сохраняет номер точки и различает статусы при одинаковом номере заказа', () => {
    const row = {
      ...order,
      status_order_: '6',
      status_order: 'Получен',
      sum: '759',
    };
    expect(historyRow(row)).toMatchObject({
      id: 501,
      pointId: 8,
      status: 'done',
      label: 'Получен',
      sum: 759,
    });
    expect(historyRow({ ...row, point_id: 9, is_delete: '1' })).toMatchObject({
      id: 501,
      pointId: 9,
      status: 'cancelled',
    });
  });

  it.each([true, false])(
    'не умножает стоимость строки повторно, сохраняет этапы и доставку, mobile=%s',
    (mobile) => {
      const data = detailView({ order, order_items }, mobile, now);
      expect(data).toMatchObject({
        active: true,
        status: 'Доставим до 16:00',
        sum: 759,
        progress: [1, 0, -1, -1],
        address: 'Самара, улица Мира, 10, кв. 5',
        lines: [{ total: 659 }, { name: 'Доставка', total: 100 }],
      });
      expect(isOrderReviewEligible(order)).toBe(false);
    }
  );

  it('показывает предупреждение о позднем самовывозе без строки доставки', () => {
    const pickup = {
      ...order,
      type_order_: 2,
      status_order: 4,
      max_time_order_time: '21:15',
      point_name: 'Мира 3',
    };
    const data = detailView({ order: pickup, order_items }, true, now);
    expect(data).toMatchObject({
      warning: true,
      cafe: 'Мира 3',
      status: 'Ждёт в кафе, можно забирать',
    });
    expect(data?.lines).toHaveLength(1);
  });

  it('сохраняет данные отзыва и не разрешает отмену выполненного заказа', () => {
    const closed = { ...order, status_order: 6, close_date_time: '14:45' };
    expect(detailView({ order: closed }, true, now)).toMatchObject({
      active: false,
      status: 'Доставили в 14:45',
    });
    expect(isOrderReviewEligible(closed)).toBe(true);
    const deleted = { ...closed, is_delete: 1, del_date_time: '14:30' };
    expect(detailView({ order: deleted }, true, now)).toMatchObject({
      active: false,
      status: 'Отменили в 14:30',
    });
    expect(isOrderReviewEligible(deleted)).toBe(false);
  });
});
