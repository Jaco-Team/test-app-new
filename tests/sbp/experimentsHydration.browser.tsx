import { act, useEffect } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { useFlagContext } from 'yandex-metrica-ab-react';
import { ClientMetricaProvider } from '@/site/app/layout/ClientMetricaProvider';
import { isIsolatedSite } from '@/site/shared/routing/tracking';

vi.mock('@/site/shared/routing/tracking', () => ({ isIsolatedSite: vi.fn() }));

type Request = {
  clientId: string;
  callback: (data: { flags: Record<string, string[]> }) => void;
};
const ymab = vi.fn<(request: Request) => void>();
const load = vi.fn();
const impression = vi.fn();
let container: HTMLDivElement;
let root: Root | undefined;

function Catalog() {
  const { ready, value } = useFlagContext('cart_cta_variant', true);
  useEffect(() => {
    load();
    impression();
  }, []);
  return (
    <main>
      <input aria-label="Поиск" />
      <output>{ready ? value || 'control' : 'pending'}</output>
    </main>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // Настоящий хук SDK видит готовую функцию и не вставляет внешний скрипт.
  vi.stubGlobal('ymab', ymab);
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  container.remove();
  vi.unstubAllGlobals();
});

it.each([375, 768, 1440])(
  'гидратация и ответ эксперимента сохраняют страницу без повторных запросов и показов, %i px',
  async (width) => {
    await page.viewport(width, 900);
    vi.mocked(isIsolatedSite).mockReturnValue(false);
    container.innerHTML =
      '<main><input aria-label="Поиск"><output>pending</output></main>';
    const input = container.querySelector('input')!;
    input.focus();
    input.value = 'Филадельфия';
    const recover = vi.fn();
    await act(async () => {
      root = hydrateRoot(
        container,
        <ClientMetricaProvider>
          <Catalog />
        </ClientMetricaProvider>,
        {
          onRecoverableError: recover,
        }
      );
    });
    expect(ymab).toHaveBeenCalledOnce();
    const [request] = ymab.mock.calls[0];
    expect(request.clientId).toBe('metrika.47085879');
    expect(container.textContent).toBe('pending');
    await act(async () =>
      request.callback({ flags: { cart_cta_variant: ['cta_text_price'] } })
    );
    expect(container.textContent).toBe('cta_text_price');
    expect(container.querySelector('input')).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('Филадельфия');
    expect(recover).not.toHaveBeenCalled();
    expect(ymab).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledOnce();
    expect(impression).toHaveBeenCalledOnce();
  }
);

it('в изолированной сборке оставляет контрольный вариант без обращения к SDK', async () => {
  vi.mocked(isIsolatedSite).mockReturnValue(true);
  container.innerHTML =
    '<main><input aria-label="Поиск"><output>control</output></main>';
  await act(async () => {
    root = hydrateRoot(
      container,
      <ClientMetricaProvider>
        <Catalog />
      </ClientMetricaProvider>
    );
  });
  expect(container.textContent).toBe('control');
  expect(ymab).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledOnce();
});
