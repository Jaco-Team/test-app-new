import { cartLine } from '../shared/cartFixtures';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { expect, it, vi } from 'vitest';
import {
  useCartStore,
  useHomeStore,
  useProfileStore,
} from '@/site/entities/session';
import HomePromo from '@/site/widgets/banners/ui/HomePromo';

vi.mock('next/router', () => ({ default: {} }));
vi.mock('@/site/shared/api/client', () => ({
  api: vi.fn(),
  apiAddress: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  reachGoalSplit: vi.fn(),
}));
vi.mock('@/storefront/shared/lib/sanitizeHtml', () => ({
  sanitizeHtml: vi.fn(),
}));
vi.mock('@/site/features/promotion/ui/productImage', () => ({
  default: () => null,
}));
vi.mock('@/storefront/widgets/home/ui/banner-list/BannerMedia', () => ({
  BannerMedia: () => null,
}));

it.each([375, 768, 1440])(
  'на %i px баннер показывает и передаёт в аналитику цену акции',
  async (width) => {
    await page.viewport(width, 900);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('ymDataLayer', []);
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const home = useHomeStore.getState();
    const cart = useCartStore.getState();
    const profile = useProfileStore.getState();
    try {
      useProfileStore.setState({ saveUserActions: vi.fn() });
      useCartStore.setState({
        items: [],
        allItems: [{ id: 11, name: 'Пепперони', price: 659 }],
        plus: () => useCartStore.setState({ items: [cartLine(11)] }),
        getInfoPromo: vi.fn(),
      });
      home.setActiveBanner(true, {
        id: 1,
        title: 'Спецпредложение',
        info: {
          promo_action: 3,
          name: 'ПИЦЦА',
          items_on_price: [{ id: 11, price: 100 }],
        },
      });
      await act(async () => root.render(<HomePromo city="samara" />));
      const dialog = getByRole(document.body, 'dialog', {
        name: 'Спецпредложение',
      });
      const add = getByRole(dialog, 'button', {
        name: /Добавить Пепперони в корзину за 100\s*₽/,
      });
      expect(dialog.textContent).not.toContain('659');
      await act(async () => add.click());
      expect(window.ymDataLayer).toMatchObject([
        { ecommerce: { add: { products: [{ price: '100' }] } } },
      ]);
    } finally {
      await act(async () => root.unmount());
      host.remove();
      useHomeStore.setState(home, true);
      useCartStore.setState(cart, true);
      useProfileStore.setState(profile, true);
      vi.unstubAllGlobals();
    }
  }
);
