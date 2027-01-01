import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { useFlagContext } from 'yandex-metrica-ab-react';
import { ClientMetricaProvider } from '@/site/app/layout/ClientMetricaProvider';
import { TrackingScripts } from '@/site/app/layout/TrackingScripts';
import Header from '@/site/app/layout/Header';
import YandexCallback from '@/pages/yaauth';

vi.mock('@/site/shared/routing/tracking', async (original) => ({
  ...(await original<typeof import('@/site/shared/routing/tracking')>()),
  isIsolatedSite: () => false,
}));
vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/[city]/about',
    asPath: '/samara/about',
    query: {},
  }),
}));
vi.mock('next/script', () => ({
  default: ({ id, children, src }: ComponentProps<'script'>) =>
    createElement('script', { id, src }, children),
}));

function ProductButton() {
  const { value, ready } = useFlagContext('cart_cta_variant', true);
  return createElement('button', null, ready ? value : '349 ₽');
}

test('SSR сохраняет товары до загрузки экспериментов, без второй инициализации Varioqub', () => {
  const html = renderToStaticMarkup(
    createElement(ClientMetricaProvider, null, createElement(ProductButton))
  );
  expect(html).toBe('<button>349 ₽</button>');
  const tracking = renderToStaticMarkup(
    createElement(TrackingScripts, { city: 'samara' })
  );
  expect(tracking).toContain('ym-city-100325084');
  expect(tracking).not.toMatch(/varioqub|expjs|ymab/i);
});

test('загрузчик токена Яндекс ID подключается только на странице возврата', () => {
  const header = renderToStaticMarkup(
    createElement(Header, {
      city: 'samara',
      city_list: [{ link: 'samara', name: 'Самара' }],
    })
  );
  expect(header).toContain('сейчас Самара');
  expect(header).not.toContain('passport-sdk');
  expect(renderToStaticMarkup(createElement(YandexCallback))).toContain(
    'sdk-suggest-token'
  );
});
