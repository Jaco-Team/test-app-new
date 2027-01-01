import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { expect, it, vi } from 'vitest';
import type { CartState } from '@/site/entities/session/types';
import CheckoutDialogs from '@/site/widgets/cart/ui/CheckoutDialogs';

const fixture = vi.hoisted(() => ({ cart: {} as Partial<CartState> }));
vi.mock('@/site/widgets/cart/ui/confirmForm', () => ({ default: () => null }));
vi.mock('@/site/widgets/cart/ui/payForm', () => ({ default: () => null }));
vi.mock('@/site/entities/session', () => ({
  useCartStore: Object.assign(
    (select: (state: Partial<CartState>) => unknown) => select(fixture.cart),
    { getState: () => fixture.cart }
  ),
}));

const reviews = [
  {
    changes: ['Доставка — 120 ₽ → 190 ₽'],
    total: 640,
    action: 'Подтвердить сумму',
    approved: true,
  },
  {
    changes: [
      'Пицца — 1 шт. за 400 ₽ → 1 шт. за 320 ₽',
      'Итого — 950 ₽ → 870 ₽',
    ],
    total: 870,
    action: 'Вернуться к заказу',
    approved: false,
  },
];

it.each(
  [320, 768, 1440].flatMap((width) =>
    reviews.map((review) => ({ width, ...review }))
  )
)(
  'показывает разницу и обрабатывает «$action» на ширине $width',
  async ({ width, changes, total, action, approved }) => {
    await page.viewport(width, 667);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const finish = vi.fn();
    fixture.cart = { quoteReview: { changes, total, finish } };
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      await act(async () => root.render(<CheckoutDialogs cityName="samara" />));
      const dialog = getByRole(document.body, 'dialog');
      for (const change of changes)
        expect(dialog.textContent).toContain(change);
      expect(dialog.textContent).toContain(`К оплате ${total} ₽`);
      expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth + 1);
      expect(finish).not.toHaveBeenCalled();
      const button = getByRole(dialog, 'button', { name: action });
      await act(async () => button.click());
      expect(finish).toHaveBeenCalledExactlyOnceWith(approved);
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  }
);
