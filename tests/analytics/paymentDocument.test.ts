import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import Document from '@/pages/_document';

vi.mock('next/document', () => ({
  Html: 'html',
  Head: 'head',
  Main: 'main',
  NextScript: () => null,
}));
vi.mock('@/site/shared/ui/Font', () => ({ roboto: { variable: 'test-font' } }));

function documentHtml(page: string) {
  vi.stubEnv('UMAMI_WEBSITE_ID', 'test-website');
  return renderToStaticMarkup(
    createElement(Document, {
      __NEXT_DATA__: { page, props: {}, query: {}, buildId: 'test' },
    })
  );
}

afterEach(() => vi.unstubAllEnvs());

it.each([
  '/[city]/only_pay_page',
  '/togliatti/only_pay_page',
  '/samara/only_pay_page?token=private',
])(
  'не вставляет скрипты аналитики в исходный документ страницы оплаты %s',
  (page) => {
    const html = documentHtml(page);
    expect(html).toContain('name="referrer" content="no-referrer"');
    expect(html).not.toContain('<script');
  }
);

it('сохраняет аналитику для обычной страницы города', () => {
  const html = documentHtml('/[city]/zakazy');
  expect(html).toContain('vk-openapi');
  expect(html).toContain('data-website-id="test-website"');
  expect(html).toContain('window.dataLayer');
});
