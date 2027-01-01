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

it.each([320, 768, 1440])(
  'показывает разницу и запрашивает согласие на ширине %i',
  async (width) => {
    await page.viewport(width, 667);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const finish = vi.fn();
    fixture.cart = {
      quoteReview: {
        changes: ['Доставка — 120 ₽ → 190 ₽'],
        total: 640,
        finish,
      },
    };
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      await act(async () => root.render(<CheckoutDialogs cityName="samara" />));
      const dialog = getByRole(document.body, 'dialog');
      expect(dialog.textContent).toContain('Доставка — 120 ₽ → 190 ₽');
      expect(dialog.textContent).toContain('К оплате 640 ₽');
      expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth + 1);
      expect(finish).not.toHaveBeenCalled();
      const button = getByRole(dialog, 'button', { name: 'Подтвердить сумму' });
      await act(async () => button.click());
      expect(finish).toHaveBeenCalledWith(true);
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  }
);
