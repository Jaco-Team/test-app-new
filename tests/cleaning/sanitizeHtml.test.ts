import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { sanitizeHtml } from '@/storefront/shared/lib/sanitizeHtml';

describe('очистка HTML из админки', () => {
  it.each([
    ['<p>Текст</p><script>alert(1)</script>', '<p>Текст</p>'],
    ['<img src=x onerror=alert(1)>', '<img src="x" />'],
    ['<p onclick="alert(1)">Текст</p>', '<p>Текст</p>'],
    ['<a href="javascript:alert(1)">Ссылка</a>', '<a>Ссылка</a>'],
    ['<a href="java&#115;cript:alert(1)">Ссылка</a>', '<a>Ссылка</a>'],
    ['<img src="data:image/svg+xml,<svg onload=alert(1)>">', '<img />'],
    ['<iframe src="https://evil.test"></iframe><p>Текст</p>', '<p>Текст</p>'],
    ['<svg><g onload="alert(1)"></g></svg>', ''],
    ['<style>body{display:none}</style><p>Текст</p>', '<p>Текст</p>'],
    [
      '<p style="background-color:url(https://evil.test);position:fixed;color:#000">Текст</p>',
      '<p style="color:#000">Текст</p>',
    ],
  ])('вырезает опасное: %s', (source, expected) => {
    expect(sanitizeHtml(source)).toBe(expected);
  });

  it('сохраняет форматирование, таблицы и классы', () => {
    const html =
      '<h2 class="title">Заголовок</h2><p><strong>Жирный</strong> <em>курсив</em></p>' +
      '<ol start="2"><li>Пункт</li></ol>' +
      '<table border="1" style="width:100%"><tbody><tr><td rowspan="2">Ячейка</td></tr></tbody></table>' +
      '<details class="health-reminder__transcript"><summary>Текст</summary></details>' +
      '<a href="/samara/contacts">Контакты</a>';

    expect(sanitizeHtml(html)).toBe(html);
  });

  it.each([
    ['', 'noopener noreferrer'],
    [' rel="nofollow noopener"', 'nofollow noopener noreferrer'],
    [' rel="opener"', 'noopener noreferrer'],
  ])('дополняет rel у ссылок в новой вкладке (%s)', (rel, expected) => {
    expect(
      sanitizeHtml(`<a href="https://vk.com/" target="_BLANK"${rel}>VK</a>`)
    ).toContain(`rel="${expected}"`);
  });

  it.each([null, undefined, ''])('возвращает пустую строку для %s', (value) => {
    expect(sanitizeHtml(value)).toBe('');
  });

  it('используется во всех местах вывода HTML из админки', () => {
    const files = [
      'storefront/pages/city-selection/ui/CitySelectionContent.tsx',
      'storefront/widgets/docs/ui/DocumentContent.tsx',
      'storefront/widgets/home/ui/banner-modal/PromoPanel.tsx',
      'storefront/widgets/promotions/ui/promotion-detail/BannerFullPC.tsx',
    ];
    for (const entry of readdirSync('site', {
      recursive: true,
      withFileTypes: true,
    })) {
      if (entry.isFile() && /\.[jt]sx?$/.test(entry.name)) {
        files.push(join(entry.parentPath, entry.name));
      }
    }

    const unsafe = files.filter((file) => {
      const source = readFileSync(file, 'utf8');
      return (
        source.includes('dangerouslySetInnerHTML') &&
        !source.includes('sanitizeHtml(') &&
        !(
          file === join('site', 'shared', 'ui', 'StructuredData.tsx') &&
          source.includes('serializeStructuredData(data)')
        )
      );
    });

    expect(unsafe).toEqual([]);
  });
});
