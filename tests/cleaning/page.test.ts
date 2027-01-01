import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { assert, describe, expect, it, vi } from 'vitest';
import CleaningSchedulePage, {
  getStaticPaths,
  getStaticProps,
} from '../../pages/cleaning/[location]/[document]';
import { CleaningSchedule } from '../../storefront/pages/service/ui/CleaningSchedule';
import { getCleaningSchedulePaths } from '../../storefront/shared/lib/cleaningSchedules';
import { reachGoalAllCounters } from '@/site/shared/analytics/metrika';

vi.mock('next/router', () => ({
  useRouter: () => ({ isReady: false, query: {} }),
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoalAllCounters: vi.fn(),
}));
vi.mock('@/site/shared/ui/Meta', () => ({
  default: ({
    title,
    robots,
    children,
  }: {
    title: string;
    robots: string;
    children: ReactNode;
  }) => createElement('div', { title, 'data-robots': robots }, children),
}));

function expectPdfLinks(html: string, url: string) {
  const links = html.match(/<a [^>]+>/g) ?? [];
  expect(links).toHaveLength(2);
  for (const link of links) {
    expect(link).toContain(`href="${url}"`);
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
  }
}

describe('страница графика уборок до гидратации', () => {
  it('публикует только известные адреса и не генерирует страницы для неизвестных', () => {
    expect(getStaticPaths()).toEqual({
      paths: getCleaningSchedulePaths(),
      fallback: false,
    });
    for (const params of [
      undefined,
      { location: 'unknown', document: 'guest-toilet' },
      { location: 'pobedy-10', document: 'other' },
    ]) {
      expect(getStaticProps({ params })).toEqual({ notFound: true });
    }
  });

  it.each(getCleaningSchedulePaths())(
    'показывает график для $params.location без JavaScript',
    ({ params }) => {
      const { props } = getStaticProps({ params });
      assert.isDefined(props);
      const { title, cafeName, url } = props.schedule;
      const html = renderToStaticMarkup(
        createElement(CleaningSchedulePage, props)
      );
      expect(html).toContain(`title="${title} — кафе Жако, ${cafeName}"`);
      expect(html).toContain('data-robots="noindex, nofollow"');
      expect(html).toContain(`<h1>${title}</h1>`);
      expect(html).toContain(`Кафе «${cafeName}»`);
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain('role="status"');
      expectPdfLinks(html, url);
      expect(html).not.toMatch(/cleaning-example|viewer_version/);
      expect(reachGoalAllCounters).not.toHaveBeenCalled();
    }
  );

  it('сохраняет обе ссылки на оригинал, если просмотр недоступен', () => {
    const { props } = getStaticProps(getCleaningSchedulePaths()[0]);
    assert.isDefined(props);
    const { schedule } = props;
    const html = renderToStaticMarkup(
      createElement(CleaningSchedule, {
        ...schedule,
        documentUrl: schedule.url,
        state: 'error',
      })
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-busy="false"');
    expect(html).not.toContain('role="status"');
    expectPdfLinks(html, schedule.url);
  });
});
