import type { CartState } from '@/site/entities/session/types';
import { required } from '../shared/required';
import { act, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole, queryByRole } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  state: {} as Partial<CartState>,
  revision: 0,
  listeners: new Set<() => void>(),
  hosted: vi.fn(),
  retry: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  alert: vi.fn(),
}));
vi.mock('next/router', () => ({ useRouter: () => ({ push: fixture.push }) }));
vi.mock('@/site/entities/session', () => {
  const useCartStore = (selector: (value: Partial<CartState>) => unknown) =>
    selector(
      useSyncExternalStore(
        (listener) => {
          fixture.listeners.add(listener);
          return () => fixture.listeners.delete(listener);
        },
        () => fixture.state
      )
    );
  useCartStore.getState = () => fixture.state;
  return {
    useCartStore,
    useHeaderStoreNew: (
      selector: (value: {
        token: string;
        showLoad: () => void;
        setActiveModalAlert: () => void;
      }) => unknown
    ) =>
      selector({
        token: 'user-token',
        showLoad: () => {},
        setActiveModalAlert: fixture.alert,
      }),
    useCitiesStore: (
      selector: (value: { thisCity: string; thisCityRu: string }) => unknown
    ) => selector({ thisCity: 'togliatti', thisCityRu: 'Тольятти' }),
    useProfileStore: Object.assign(
      (
        selector: (value: {
          getOrderList: typeof fixture.refresh;
          sessionRevision: number;
        }) => unknown
      ) =>
        selector({
          getOrderList: fixture.refresh,
          sessionRevision: fixture.revision,
        }),
      { getState: () => ({ sessionRevision: fixture.revision }) }
    ),
  };
});
vi.mock('@/site/widgets/cart/ui/cartConfirmMap', () => ({
  default: () => null,
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  buildPurchasePayload: vi.fn(),
  reachGoal: vi.fn(),
  trackPurchase: vi.fn(),
}));
import { reachGoal, trackPurchase } from '@/site/shared/analytics/metrika';
import ConfirmForm from '../../site/widgets/cart/ui/confirmForm';

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
function update(value: Partial<CartState>) {
  fixture.state = { ...fixture.state, ...value };
  fixture.listeners.forEach((listener) => listener());
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.clearAllMocks();
  fixture.state = {
    openConfirmForm: true,
    typePay: { id: 'online', name: 'Картой на сайте' },
    typeOrder: 'dev',
    cardPreflightState: 'idle',
    paidConfirmationState: 'idle',
    cardPaymentState: 'error',
    cardHostedFallback: null,
    retryCardPayment: fixture.retry,
    payCardOnHostedPage: fixture.hosted,
    // Дата не сегодня: форма не закрывается по вечернему ограничению приёма заказов.
    dateTimeOrder: { id: 1, name: 'Позже', date: '2099-01-01' },
    itemsOffDops: [],
    dopListCart: [],
    allPrice: 1488,
    free_drive: 0,
    orderAddr: { sum_div: 199 },
    checkNewOrder: {
      order: {
        order_id: 890427,
        point_id: 3,
        type_order_: 1,
        street: 'Ярославская улица',
        home: '13',
        kv: '37',
        max_time_order: 'Как можно скорее',
      },
      items: [
        { name: 'Бургер-пицца', count: 1, price: 709 },
        { name: 'Тартуфо', count: 1, price: 779 },
      ],
    },
    setConfirmForm: vi.fn(),
    cancelCardPayment: vi.fn(),
    resetCardPreflight: vi.fn(),
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it.each([
  [375, 'cash'],
  [768, 'sbp'],
  [1440, 'online'],
] as const)(
  'проверяет статус после потери ответа и открывает историю, %i px, %s',
  async (width, method) => {
    await page.viewport(width, 900);
    update({
      typePay: { id: method, name: method },
      cardPreflightState: 'checking_order',
      checkNewOrder: null,
    });
    await act(async () => root.render(<ConfirmForm />));
    expect(getByRole(document.body, 'status').textContent).toContain(
      'Проверяем заказ'
    );
    await act(async () =>
      update({
        cardPreflightState: 'uncertain',
        orderAttemptRetry: fixture.retry,
      })
    );
    await act(async () =>
      getByRole(document.body, 'button', { name: 'Проверить заказ' }).click()
    );
    expect(fixture.retry).toHaveBeenCalledOnce();
    await act(async () =>
      getByRole(document.body, 'button', {
        name: 'Проверить историю заказов',
      }).click()
    );
    expect(fixture.push).toHaveBeenCalledWith('/togliatti/zakazy');
  }
);

describe('закрытие подтверждения по времени города', () => {
  afterEach(() => vi.useRealTimers());

  it.each([375, 768, 1440])(
    'закрывает заказ на сегодня ровно в 21:35, ширина %s',
    async (width) => {
      await page.viewport(width, 900);
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(new Date('2026-12-31T17:34:59Z'));
      update({ dateTimeOrder: { id: -1, name: 'В ближайшее время' } });
      await act(async () => root.render(<ConfirmForm />));
      expect(fixture.state.setConfirmForm).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(fixture.state.setConfirmForm).toHaveBeenCalledExactlyOnceWith(
        false
      );
      expect(fixture.alert).toHaveBeenCalledExactlyOnceWith(
        true,
        'Сегодня заказы больше не принимаются!',
        false
      );
    }
  );

  it.each([375, 768, 1440])(
    'оставляет заказ на завтра после 21:35 и при смене дня, ширина %s',
    async (width) => {
      await page.viewport(width, 900);
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(new Date('2026-12-31T19:59:59Z'));
      update({
        dateTimeOrder: { id: '10:00', name: 'Позже', date: '2027-01-01' },
      });
      await act(async () => root.render(<ConfirmForm />));
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(fixture.state.setConfirmForm).not.toHaveBeenCalled();
      expect(fixture.alert).not.toHaveBeenCalled();
    }
  );
});

describe('страница ЮKassa в форме подтверждения, когда встроенная форма не открылась', () => {
  it.each([375, 768, 1440])(
    'предлагает оплату на сайте ЮKassa рядом с повтором на ширине %s',
    async (width) => {
      await page.viewport(width, 900);
      await act(async () => root.render(<ConfirmForm />));
      expect(
        getByRole(document.body, 'button', {
          name: 'Повторить загрузку формы оплаты',
        })
      ).toBeTruthy();
      expect(
        queryByRole(document.body, 'button', {
          name: 'Оплатить на сайте ЮKassa',
        })
      ).toBeNull();
      await act(async () => update({ cardHostedFallback: 'widget_timeout' }));
      const hosted = getByRole(document.body, 'button', {
        name: 'Оплатить на сайте ЮKassa',
      });
      expect(document.body.textContent).toContain(
        'Можно оплатить заказ на защищённой странице ЮKassa.'
      );
      expect(hosted.getBoundingClientRect().right).toBeLessThanOrEqual(width);
      expect(hosted.getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
      await act(async () => hosted.click());
      expect(fixture.hosted).toHaveBeenCalledTimes(1);
      await act(async () =>
        getByRole(document.body, 'button', {
          name: 'Повторить загрузку формы оплаты',
        }).click()
      );
      expect(fixture.retry).toHaveBeenCalledTimes(1);
      await act(async () =>
        update({ cardPaymentState: 'loading', cardHostedFallback: null })
      );
      expect(
        queryByRole(document.body, 'button', {
          name: 'Оплатить на сайте ЮKassa',
        })
      ).toBeNull();
      expect(document.body.textContent).toContain('Загружаем форму оплаты');
      const target = document.getElementById('payment-form-confirm');
      expect(target).toBeTruthy();
      await act(async () => update({ cardPaymentState: 'ready' }));
      expect(document.getElementById('payment-form-confirm')).toBe(target);
    }
  );
});

it.each([375, 768, 1440])(
  'СБП на ширине %s открывается только с готовой ссылкой',
  async (width) => {
    await page.viewport(width, 900);
    const redirect = vi.fn();
    update({
      typePay: { id: 'sbp', name: 'СБП на сайте' },
      sbpPaymentState: 'ready',
      startSbpRedirect: redirect,
    });
    await act(async () => root.render(<ConfirmForm />));
    const pay = () =>
      queryByRole(document.body, 'button', { name: 'Оплатить СБП' });
    expect(pay()).toBeNull();
    expect(document.getElementById('payment-form-confirm')).toBeNull();
    await act(async () =>
      update({ sbpPaymentUrl: 'https://example.test/pay' })
    );
    await act(async () => required(pay()).click());
    expect(redirect).toHaveBeenCalledTimes(1);
    await act(async () => update({ sbpPaymentState: 'pending' }));
    expect(pay()).toBeNull();
    expect(document.body.textContent).toContain(
      'Ожидаем подтверждения в приложении банка'
    );
    await act(async () => update({ sbpPaymentState: 'error' }));
    expect(document.body.textContent).toContain(
      'Не удалось открыть оплату СБП'
    );
    expect(pay()).toBeNull();
  }
);

it.each([375, 768, 1440])(
  'подтверждение наличными на ширине %s показывает сумму сервера и возвращает к редактированию',
  async (width) => {
    await page.viewport(width, 900);
    Object.assign(fixture.state, {
      typePay: { id: 'cash', name: 'Наличными курьеру' },
      itemsCount: 2,
      setActiveModalBasket: vi.fn(),
      trueOrderCash: vi.fn(),
    });
    Object.assign(required(fixture.state.checkNewOrder?.order), {
      sum_order: 1587,
      promo_name: 'ПРОМО',
      sdacha: 2000,
      comment: 'Позвонить у подъезда',
    });
    await act(async () => root.render(<ConfirmForm />));
    const review = getByRole(document.body, 'dialog', {
      name: 'Проверьте заказ',
    });
    expect(review.querySelectorAll('[role="listitem"]')).toHaveLength(2);
    expect(
      required(review.querySelector('output')).textContent.replace(/\s/g, '')
    ).toEqual('1587₽');
    expect(review.textContent).toContain('Применили промокод ПРОМО');
    expect(review.textContent).toContain('Позвонить у подъезда');
    await act(async () =>
      getByRole(review, 'button', { name: 'Изменить заказ' }).click()
    );
    expect(fixture.state.setConfirmForm).toHaveBeenCalledWith(false);
    expect(fixture.state.setActiveModalBasket).toHaveBeenCalledTimes(
      width > 667 ? 1 : 0
    );
    expect(fixture.state.trueOrderCash).not.toHaveBeenCalled();
  }
);

it('при смене пользователя после подтверждения не очищает новую корзину и не открывает чужой заказ', async () => {
  Object.assign(fixture.state, {
    typePay: { id: 'cash', name: 'Наличными курьеру' },
    trueOrderCash: vi.fn().mockResolvedValue(true),
    itemsCount: 2,
    clearCartData: vi.fn(),
    setPayForm: vi.fn(),
  });
  await act(async () => root.render(<ConfirmForm />));
  vi.useFakeTimers();
  try {
    await act(async () =>
      getByRole(document.body, 'button', { name: 'Подтвердить заказ' }).click()
    );
    expect(fixture.state.trueOrderCash).toHaveBeenCalledOnce();
    fixture.revision++;
    await act(async () => vi.advanceTimersByTimeAsync(2100));
    expect(fixture.state.clearCartData).not.toHaveBeenCalled();
    expect(fixture.push).not.toHaveBeenCalled();
    expect(fixture.refresh).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it.each([375, 768, 1440])(
  'передаёт в отложенную очистку снимок оплаченной корзины на ширине %s',
  async (width) => {
    await page.viewport(width, 900);
    const checkoutCart = {
      cartKey: 'исходные товары',
      cartVersion: 'до оформления',
      ownerKey: 'пользователь',
      city: 'togliatti',
    };
    const clearCartData = vi.fn();
    update({
      typePay: { id: 'cash', name: 'Наличными курьеру' },
      itemsCount: 2,
      trueOrderCash: vi.fn().mockResolvedValue(true),
      setPayForm: vi.fn(),
      clearCartData,
      checkoutCart,
    });
    await act(async () => root.render(<ConfirmForm />));
    vi.useFakeTimers();
    try {
      await act(async () =>
        getByRole(document.body, 'button', {
          name: 'Подтвердить заказ',
        }).click()
      );
      await act(async () =>
        update({
          checkoutCart: { ...checkoutCart, cartVersion: 'после оформления' },
        })
      );
      expect(clearCartData).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(trackPurchase).toHaveBeenCalledOnce());
      await act(async () => vi.advanceTimersByTimeAsync(2100));
      expect(clearCartData).toHaveBeenCalledWith(checkoutCart);
    } finally {
      vi.useRealTimers();
    }
  }
);

it.each([true, false])(
  'после подтверждения наличными очищает корзину и открывает заказы, первая отправка аналитики %s',
  async (first) => {
    vi.mocked(trackPurchase).mockReturnValueOnce(first);
    const confirm = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    Object.assign(fixture.state, {
      typePay: { id: 'cash', name: 'Наличными курьеру' },
      trueOrderCash: confirm,
      itemsCount: 2,
      clearCartData: vi.fn(),
      setPayForm: vi.fn(),
    });
    required(fixture.state.checkNewOrder?.order).sum_order = 1687;
    await act(async () => root.render(<ConfirmForm />));
    const button = getByRole<HTMLButtonElement>(document.body, 'button', {
      name: 'Подтвердить заказ',
    });
    await act(async () => button.click());
    expect(button.disabled).toBe(false);
    expect(fixture.state.clearCartData).not.toHaveBeenCalled();
    expect(trackPurchase).not.toHaveBeenCalled();
    vi.useFakeTimers();
    try {
      await act(async () => button.click());
      expect(button.disabled).toBe(true);
      await act(async () => button.click());
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(confirm).toHaveBeenLastCalledWith('user-token', 3, 890427);
      // Web Locks передаёт управление вкладке асинхронно, отдельно от таймеров формы.
      await vi.waitFor(() => expect(trackPurchase).toHaveBeenCalledOnce());
      expect(vi.mocked(reachGoal).mock.calls.map(([goal]) => goal)).toEqual(
        first ? ['pay_order', 'pay_order_dev_cash'] : []
      );
      await act(async () => vi.advanceTimersByTimeAsync(2100));
      expect(fixture.state.clearCartData).toHaveBeenCalledTimes(1);
      expect(fixture.state.setConfirmForm).toHaveBeenCalledWith(false);
      expect(fixture.state.setPayForm).toHaveBeenCalledWith(false);
      expect(fixture.push).toHaveBeenCalledWith('/togliatti/zakazy');
      expect(fixture.refresh).toHaveBeenCalledWith(
        'zakazy',
        'togliatti',
        'user-token',
        { force: true }
      );
    } finally {
      vi.useRealTimers();
    }
  }
);
