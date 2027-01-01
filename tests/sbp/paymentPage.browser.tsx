import { required } from '../shared/required';
import { act, type PropsWithChildren } from 'react';
import type { AppProps } from 'next/app';
import { createRoot } from 'react-dom/client';
import { getByRole } from '@testing-library/dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import OnlyPayPage from '@/pages/[city]/only_pay_page';
import MyApp from '@/site/app/SiteApp';

const fixture = vi.hoisted(() => ({
  token: '',
  load: vi.fn(),
  event: vi.fn(),
  end: vi.fn(),
  script: vi.fn(() => null),
  metrica: vi.fn(() => null),
  hit: vi.fn(),
  events: { on: vi.fn(), off: vi.fn() },
}));
vi.mock('next/script', () => ({ default: fixture.script }));
vi.mock('next/router', () => ({
  useRouter: () => ({ events: fixture.events }),
}));
vi.mock('@mui/material/styles', () => ({
  createTheme: () => ({}),
  ThemeProvider: ({ children }: PropsWithChildren) => children,
}));
vi.mock('@sentry/nextjs', () => ({
  ErrorBoundary: ({ children }: PropsWithChildren) => children,
}));
vi.mock('yandex-metrica-ab-react', () => ({
  useExperiments: fixture.metrica,
}));
vi.mock('@/site/app/layout/Header', () => ({ default: () => null }));
vi.mock('@/site/entities/session', () => ({ useProfileStore: {} }));
vi.mock('@/site/widgets/product/ui/ProductModal', () => ({
  default: () => null,
}));
vi.mock('@/site/features/recommendations/ui/recommendationToast', () => ({
  default: () => null,
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  hitAll: fixture.hit,
  reachGoal: vi.fn(),
}));
vi.mock('@/site/shared/monitoring/clientMonitoring', () => ({
  INTERNET_ISSUE_EVENT_NAME: 'internet_issue',
  isCustomSentryMonitoringEnabled: () => true,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams({ token: fixture.token }),
}));
vi.mock('@/site/shared/lib/checkoutWidgetLoader', () => ({
  CARD_SCRIPT_TIMEOUT_MS: 5000,
  CHECKOUT_WIDGET_SCRIPT_CONTEXT: {},
  ensureYooMoneyCheckoutWidget: fixture.load,
  getPaymentWidgetErrorCode: () => 'unknown',
}));
vi.mock('@/site/shared/api/client', () => ({
  getPaymentFlowId: () => 'test',
  beginPaymentFlow: vi.fn(),
  endPaymentFlow: fixture.end,
  trackPaymentClientEvent: fixture.event,
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const router = { pathname: '/[city]/only_pay_page' } as AppProps['router'];

async function openPaymentPage(width: number) {
  await page.viewport(width, 900);
  await act(async () =>
    root.render(
      <MyApp Component={OnlyPayPage} pageProps={{}} router={router} />
    )
  );
  expect(fixture.script).not.toHaveBeenCalled();
  expect(fixture.metrica).not.toHaveBeenCalled();
  expect(fixture.hit).not.toHaveBeenCalled();
  expect(fixture.events.on).not.toHaveBeenCalledWith(
    'routeChangeComplete',
    expect.any(Function)
  );
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.clearAllMocks();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it.each([375, 768, 1440])(
  'не загружает счётчики при открытии и смене формы отзыва и ошибке, ширина %s',
  async (width) => {
    await page.viewport(width, 900);
    for (const form of ['stars', 'emoji']) {
      const asPath = `/feedback/${form}/SYNTHETIC_TOKEN`;
      for (const pathname of [`/feedback/${form}/[token]`, '/_error']) {
        await act(async () =>
          root.render(
            <MyApp
              Component={() => <main>{pathname}</main>}
              pageProps={{}}
              router={{ pathname, asPath } as AppProps['router']}
            />
          )
        );
        expect(host.textContent).toBe(pathname);
        expect(fixture.script).not.toHaveBeenCalled();
        expect(fixture.metrica).not.toHaveBeenCalled();
        expect(fixture.hit).not.toHaveBeenCalled();
        expect(fixture.events.on).not.toHaveBeenCalledWith(
          'routeChangeComplete',
          expect.any(Function)
        );
      }
    }
  }
);

it.each([375, 768, 1440])(
  'без токена не загружает виджет и аналитику, ширина %s',
  async (width) => {
    fixture.token = 'short';
    await openPaymentPage(width);
    expect(host.childElementCount).toBe(0);
    expect(fixture.load).not.toHaveBeenCalled();
  }
);

it.each([375, 768, 1440])(
  'изолирует виджет, повторяет загрузку и игнорирует запоздалые события, ширина %s',
  async (width) => {
    fixture.token = 'test-token-123';
    const actions: Record<string, () => void> = {};
    const destroy = vi.fn();
    let target!: HTMLElement;
    class Widget {
      constructor({ confirmation_token }: { confirmation_token: string }) {
        expect(confirmation_token).toBe(fixture.token);
      }
      on(event: string, handler: () => void) {
        actions[event] = handler;
      }
      render(id: string) {
        target = required(document.getElementById(id), id);
        target.appendChild(document.createElement('iframe'));
      }
      destroy() {
        destroy();
        target.replaceChildren();
      }
    }
    fixture.load.mockResolvedValueOnce(null).mockResolvedValueOnce(Widget);
    await openPaymentPage(width);
    expect(getByRole(host, 'alert').textContent).toContain(
      'Не удалось загрузить форму'
    );
    await act(async () =>
      getByRole(host, 'button', { name: 'Повторить' }).click()
    );
    expect(host.querySelectorAll('#payment-form')).toHaveLength(1);
    expect(host.querySelector('#payment-form')).toBe(target);
    expect(target.querySelector('iframe')).toBeTruthy();
    expect(host.textContent).toBe('');
    await act(async () => {
      actions.success();
      actions.success();
      actions.fail();
    });
    expect(host.textContent).toBe('');
    expect(target.childElementCount).toBe(0);
    await act(async () => root.render(null));
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(
      fixture.event.mock.calls.filter(([name]) => name === 'widget_success')
    ).toHaveLength(1);
    expect(fixture.end).toHaveBeenCalledTimes(2);
  }
);
