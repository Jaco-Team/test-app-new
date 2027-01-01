import { act, createContext, useContext, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { findByRole, getByRole } from '@testing-library/dom';
import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDeviceMode } from '@/site/shared/lib/breakpoints';
import Filter from '@/site/pages/catalog/ui/filter';
import { findElement } from '../shared/required';
import { CatalogGrid } from '@/storefront/entities/product/ui/product-card/CatalogGrid';
import { CategoryRow } from '@/storefront/widgets/home/ui/catalog-menu/CategoryRow';
import { FilterButton } from '@/storefront/widgets/home/ui/catalog-menu/CatalogFilters';
import {
  OrderHistory,
  OrderDetails,
} from '@/storefront/widgets/profile/ui/OrderViews';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import '@fontsource/roboto/cyrillic-400.css';
import '@fontsource/roboto/cyrillic-500.css';
import '@fontsource/roboto/cyrillic-700.css';
import '@/styles/globals.scss';
import '@/styles/header/headerMobile.scss';
import '@/styles/header/headerPC.scss';
import '@/styles/home/menuCatMobile.scss';
import '@/styles/home/filter.scss';
import '@/styles/home/cardItemMobile.scss';
import '@/styles/home/cardItemPC.scss';
import '@/storefront/widgets/profile/ui/ProfileContent.scss';

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const tags = ['Много рыбки', 'Лосось', 'Авокадо', 'Креветка'].map(
  (name, index) => ({ id: index + 1, name })
);
const categories = ['Роллы', 'Пицца', 'Блюда'].map((label) => ({
  id: label,
  label,
  wide: false,
}));
const defaults = {
  all_tags: tags,
  filterActive: true,
  isOpenFilter: false,
  filterItems: (_id: number) => {},
  setActiveFilter: (_open: boolean) => {},
};
const CatalogContext = createContext(defaults);
vi.mock('@/storefront/shared/ui/Font', () => ({ roboto: { variable: '' } }));
vi.mock('@/site/entities/session', () => ({
  useHomeStore: (select: (state: typeof defaults) => unknown) =>
    select(useContext(CatalogContext)),
  useHeaderStoreNew: (select: (state: { activePage: string }) => unknown) =>
    select({ activePage: 'home' }),
  useCartStore: (select: (state: { allItems: [] }) => unknown) =>
    select({ allItems: [] }),
}));

function Catalog({ mobile }: { mobile: boolean }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<number>();
  const value = {
    ...defaults,
    filterItems: setFilter,
    isOpenFilter: open,
    setActiveFilter: setOpen,
  };
  return (
    <CatalogContext.Provider value={value}>
      <header
        className={mobile ? 'headerMobile' : 'headerNew'}
        style={{ position: 'fixed', inset: '0 0 auto' }}
      />
      <div style={{ height: 340 }} />
      <main className="store-home__menu" style={{ minHeight: '200vh' }}>
        {mobile && (
          <nav className="menuCatMobile" aria-label="Категории">
            <CategoryRow label="Меню" items={categories} current="Роллы">
              <FilterButton
                selected={filter !== undefined}
                open={open}
                onClick={() => setOpen(true)}
              />
            </CategoryRow>
          </nav>
        )}
        <Filter
          mobile={mobile}
          groups={[]}
          criteria={{ tag_filter: filter ?? '' }}
        />
        <CatalogGrid first mobile={mobile}>
          <div data-testid="product">
            {filter === undefined ? 'Сет' : 'Филадельфия'}
          </div>
        </CatalogGrid>
      </main>
    </CatalogContext.Provider>
  );
}

async function press(button: HTMLElement) {
  await act(async () => {
    button.focus();
    await userEvent.keyboard('{Enter}');
  });
}

describe.each([320, 667, 668, 768, 800, 801, 990, 991, 1440])(
  'Адаптивность %i px',
  (width) => {
    const mobile = width <= 667;
    const tablet = !mobile && width <= 990;
    beforeEach(async () => {
      await page.viewport(width, 900);
      expect(getDeviceMode(width)).toBe(
        mobile ? 'mobile' : tablet ? 'tablet' : 'desktop'
      );
    });

    it('выбор фильтра с клавиатуры не прячет товар под шапкой', async () => {
      await act(async () => root.render(<Catalog mobile={mobile} />));
      // Один локальный шрифт для Linux и macOS, без обращения к сети.
      await Promise.all(
        [400, 500, 700].map((weight) =>
          document.fonts.load(weight + ' 16px Roboto', 'Новинка 12')
        )
      );
      await document.fonts.ready;
      const nav = page.getByRole('navigation', {
        name: mobile ? 'Категории' : 'Фильтры',
      });
      await expect.element(nav).toMatchScreenshot('filter-' + width, {
        // Небольшой допуск на отличия растеризации глифов. Размеры сверяем отдельно.
        comparatorOptions: {
          allowedMismatchedPixelRatio: 0.015,
          threshold: 0.2,
        },
      });
      const bar = getByRole(host, 'navigation');
      expect(bar.offsetWidth).toBeCloseTo(
        width * (mobile ? 1 : tablet ? 2100 / 2200 : 2520 / 2770),
        0
      );
      if (mobile) await press(getByRole(host, 'button', { name: 'Фильтры' }));
      await press(
        await findByRole(document.body, 'button', { name: 'Лосось' })
      );
      await vi.waitFor(
        () => {
          const product = findElement(host, '[data-testid="product"]');
          expect(product.textContent).toBe('Филадельфия');
          const header = findElement(host, 'header').getBoundingClientRect();
          const top = mobile
            ? bar.getBoundingClientRect().bottom
            : header.bottom;
          expect(window.scrollY).toBeGreaterThan(0);
          expect(
            Math.abs((mobile ? product : bar).getBoundingClientRect().top - top)
          ).toBeLessThan(1.5);
          expect(product.getBoundingClientRect().top).toBeGreaterThanOrEqual(
            top - 1
          );
          expect(product.getBoundingClientRect().bottom).toBeLessThan(
            window.innerHeight
          );
          expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
            width
          );
        },
        { timeout: 3000 }
      );
    });

    it('ошибка деталей оставляет список и повторяет запрос нужного заказа', async () => {
      const current = {
        id: 8,
        pointId: 12,
        status: 'done' as const,
        label: 'Доставлен',
        sum: 500,
        date: '12.02.2026',
        time: '12:00',
      };
      const select = vi.fn();
      const retryList = vi.fn();
      await act(async () =>
        root.render(
          <div className="profile-content">
            <OrderHistory
              mobile={mobile}
              orders={[{ ...current, id: 7 }, current]}
              state="ready"
              failedOrder={current}
              retry={retryList}
              select={select}
            />
          </div>
        )
      );
      const message = getByRole(host, 'alert');
      expect(message.textContent).toContain('Не удалось открыть заказ №8');
      expect(
        getByRole(host, 'button', { name: /Открыть заказ 7/ })
      ).toBeTruthy();
      await press(
        getByRole(message, 'button', { name: /Повторить открытие/i })
      );
      expect(select).toHaveBeenCalledExactlyOnceWith(8, 12);
      expect(retryList).not.toHaveBeenCalled();
    });

    it('маскировка и раскрытие адреса не двигают окно заказа', async () => {
      const order = {
        id: 8,
        active: false,
        status: 'Доставили в 12:00',
        title: 'Заказ доставлен',
        dateTime: '12.02.2026 12:00',
        city: 'Самара',
        address: 'ул. Юбилейная, дом 40, подъезд 5, квартира 15',
        showSteps: false,
        progress: [],
        warning: false,
        sum: 500,
        lines: [{ id: '1', name: 'Ролл', count: 1, total: 500 }],
      };
      await act(async () =>
        root.render(
          <OrderDetails
            mobile={mobile}
            order={order}
            close={vi.fn()}
            cancel={vi.fn()}
            repeat={vi.fn()}
          />
        )
      );
      await document.fonts.ready;
      const dialog = getByRole(document.body, 'dialog');
      await Promise.all(
        dialog
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished)
      );
      const initial = dialog.getBoundingClientRect();
      expect(initial.top).toBeGreaterThanOrEqual(0);
      expect(initial.right).toBeLessThanOrEqual(width + 1);
      expect(initial.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
      expect(initial.height).toBeGreaterThan(100);
      expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth + 1);
      const toggle = getByRole(dialog, 'button', {
        name: mobile ? 'Показать адрес' : 'Скрыть адрес',
      });
      await press(toggle);
      expect(toggle.getAttribute('aria-label')).toBe(
        mobile ? 'Скрыть адрес' : 'Показать адрес'
      );
      expect(dialog.getBoundingClientRect().height).toBe(initial.height);
      expect(dialog.getBoundingClientRect().top).toBe(initial.top);
    });
  }
);
