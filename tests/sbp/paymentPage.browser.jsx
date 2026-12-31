import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole } from '@testing-library/dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import OnlyPayPage from '@/pages/[city]/only_pay_page';

const fixture = vi.hoisted(() => ({ token: '', load: vi.fn(), event: vi.fn(), end: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams({ token: fixture.token }) }));
vi.mock('@/utils/checkoutWidgetLoader', () => ({
  CARD_SCRIPT_TIMEOUT_MS: 5000,
  CHECKOUT_WIDGET_SCRIPT_CONTEXT: {},
  ensureYooMoneyCheckoutWidget: fixture.load,
  getPaymentWidgetErrorCode: () => 'unknown',
}));
vi.mock('@/components/api', () => ({
  getPaymentFlowId: () => 'test',
  beginPaymentFlow: vi.fn(),
  endPaymentFlow: fixture.end,
  trackPaymentClientEvent: fixture.event,
}));

let host;
let root;
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it('не запускает виджет и не показывает тестовую форму без действительного параметра', async () => {
  fixture.token = 'short';
  await act(async () => root.render(<OnlyPayPage />));
  expect(host.childElementCount).toBe(0);
  expect(fixture.load).not.toHaveBeenCalled();
});

it('повторно загружает виджет в один контейнер и игнорирует запоздалые события', async () => {
  fixture.token = 'test-token-123';
  const actions = {};
  const destroy = vi.fn();
  let target;
  class Widget {
    constructor({ confirmation_token }) {
      expect(confirmation_token).toBe(fixture.token);
    }
    on(event, handler) { actions[event] = handler; }
    render(id) {
      target = document.getElementById(id);
      target.appendChild(document.createElement('iframe'));
    }
    destroy() {
      destroy();
      target.replaceChildren();
    }
  }
  fixture.load.mockResolvedValueOnce(null).mockResolvedValueOnce(Widget);
  await act(async () => root.render(<OnlyPayPage />));
  expect(getByRole(host, 'alert').textContent).toContain('Не удалось загрузить форму');
  await act(async () => getByRole(host, 'button', { name: 'Повторить' }).click());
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
  expect(fixture.event.mock.calls.filter(([name]) => name === 'widget_success')).toHaveLength(1);
  expect(fixture.end).toHaveBeenCalledTimes(2);
});
