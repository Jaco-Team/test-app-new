import { ssrContext } from './ssrContext';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/nextjs';
import NotFoundPage from '@/pages/404';
import ErrorPage from '@/pages/_error';
import { AppErrorFallback } from '@/storefront/pages/service/ui/AppErrorFallback';

vi.mock('next/router', () => ({ useRouter: () => ({}) }));
vi.mock('next/head', () => ({
  default: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('@sentry/nextjs', () => ({
  captureUnderscoreErrorException: vi.fn(),
  captureMessage: vi.fn(),
}));

describe('Служебные страницы ошибок', () => {
  it('показывает действия 404 до чтения сохранённого города', () => {
    const html = renderToStaticMarkup(createElement(NotFoundPage));
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain('Страница не найдена</h1>');
    expect(html).toContain('← Назад');
    expect(html).toContain('href="/samara"');
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
  });

  it('сохраняет статус ответа и передаёт ошибку сервера в Sentry', async () => {
    const context = {
      ...ssrContext(),
      pathname: '/_error',
      AppTree: () => null,
    };
    context.res.statusCode = 500;
    const props = await ErrorPage.getInitialProps(context);
    expect(Sentry.captureUnderscoreErrorException).toHaveBeenCalledWith(
      context
    );
    expect(props.statusCode).toBe(500);
    const html = renderToStaticMarkup(createElement(ErrorPage, props));
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain('500</h1>');
  });

  it.each([
    [undefined, '/'],
    ['togliatti', '/togliatti'],
    ['samara', '/samara'],
  ])(
    'оставляет рабочую ссылку на главную при сбое приложения в городе %s',
    (city, href) => {
      const html = renderToStaticMarkup(
        createElement(AppErrorFallback, { city, resetError: vi.fn() })
      );
      expect(html).toContain('Обновить страницу');
      expect(html).toContain(`href="${href}"`);
    }
  );
});
