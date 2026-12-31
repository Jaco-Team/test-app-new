import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { page } from 'vitest/browser';
import { expect, it, vi } from 'vitest';
import { dish } from '@/site/entities/session/model/productData';
import { ProductAction } from '@stories/entities/product/ui/product-card/ProductAction';
import RowPC from '@/site/widgets/cart/ui/rowPC';

const state = vi.hoisted(() => ({
  check_max_count: (id: number) => (id === 17 ? 2 : 1),
  promoInfo: { status_promo: true },
  checkPromo: { st: true },
}));
vi.mock('@/site/entities/session', () => ({
  useCartStore: (select: (source: typeof state) => unknown) => select(state),
  useHomeStore: () => [],
  useCitiesStore: () => 'Самара',
}));
vi.mock('@/site/shared/ui/CdnPicture', () => ({ CdnImage: () => null }));
vi.mock('@/site/shared/analytics/metrika', () => ({ reachGoalSplit: vi.fn() }));
vi.mock('@/site/shared/ui/PageMaterial', () => ({ Button: 'button' }));

it.each([375, 768, 1440])(
  'на %i px учитывает максимум товара и приборов в карточке и строке корзины',
  async (width) => {
    await page.viewport(width, 900);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const mobile = width <= 667;
    const changeQuantity = vi.fn();
    const render = (count: number) =>
      act(async () => {
        const row = (
          <RowPC
            item={{ item_id: 17, name: 'Палочки', one_price: 0 }}
            mobile={mobile}
            count={count}
            last={false}
          />
        );
        const discounted = (
          <RowPC
            item={{
              item_id: 231,
              name: 'Подарок',
              one_price: 90,
              new_one_price: 0,
              all_price: 0,
            }}
            mobile={mobile}
            count={1}
            last
          />
        );
        root.render(
          <>
            <ProductAction
              mobile={mobile}
              count={1}
              changeQuantity={changeQuantity}
              item={dish({ id: 231, name: 'Одна порция', price: 99 })}
            />
            {mobile ? (
              <>
                {row}
                {discounted}
              </>
            ) : (
              <table>
                <tbody>
                  {row}
                  {discounted}
                </tbody>
              </table>
            )}
          </>
        );
      });
    try {
      await render(2);
      const buttons = host.querySelectorAll<HTMLButtonElement>('button.plus');
      expect(buttons).toHaveLength(3);
      expect(host.querySelector('.spanPromo')?.textContent).toBe('0 ₽');
      for (const button of buttons) expect(button.disabled).toBe(true);
      buttons[0].click();
      expect(changeQuantity).not.toHaveBeenCalled();
      expect(host.querySelectorAll('button.minus:enabled')).toHaveLength(3);
      await render(1);
      expect(buttons[1].disabled).toBe(false);
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  }
);
