import { ssrContext, type PageApi } from './ssrContext';
import { describe, expect, it, vi } from 'vitest';
import { catalogRoute } from '../../site/shared/routing/catalogRoute';
const api = vi.hoisted(() => vi.fn<PageApi>());
vi.mock('@/site/shared/api/client', () => ({ api }));
vi.mock('@/site/pages/documents/ui/CityTextPage', () => ({
  default: () => null,
}));
vi.mock('@/site/shared/api/serverHeaderCategories', () => ({
  loadHeaderCategories: vi.fn(async () => []),
}));
import { getServerSideProps } from '../../pages/[city]/[page]';

function context(
  city: string | string[],
  page: string | string[],
  query?: Record<string, string>
) {
  return ssrContext({ params: { city, page }, query });
}

describe('граница URL каталога', () => {
  it.each(['samara', 'togliatti'])(
    'сохраняет действующие ссылки %s',
    (city) => {
      expect(catalogRoute(city, 'firmennye-rolly')).toEqual({
        city,
        category: 'firmennye-rolly',
      });
      expect(catalogRoute(city, 'sroki_godnosti')).toEqual({
        city,
        category: 'sroki_godnosti',
      });
    }
  );
  it.each([
    ['.well-known', 'assetlinks.json'],
    ['wordpress', 'xmlrpc.php'],
    ['config', 'mail.php'],
    ['togliatti', 'rolly&sa=u'],
    ['samara', 'bad slug'],
    ['samara', '../menu'],
    ['samara', '%2527'],
    ['samara', ['rolly']],
    [['samara'], 'rolly'],
    ['samara', 'x'.repeat(192)],
  ])(
    'отклоняет неподходящий маршрут до обращения к API: %s/%s',
    async (city, category) => {
      api.mockClear();
      expect(catalogRoute(city, category)).toBeNull();
      expect(await getServerSideProps(context(city, category))).toEqual({
        notFound: true,
      });
      expect(api).not.toHaveBeenCalled();
    }
  );
  it('предпочитает сегменты пути одноимённым query-параметрам', async () => {
    api.mockResolvedValueOnce({ page: { category_id: 1 } });
    const result = await getServerSideProps(
      context('samara', 'rolly', { city: 'other', page: 'bad slug' })
    );
    expect(result.redirect?.destination).toBe('/samara/menu/rolly');
    expect(api).toHaveBeenLastCalledWith('contacts', {
      type: 'get_page_info',
      catalog_mode: 'compact',
      city_id: 'samara',
      page: 'rolly',
    });
  });

  it('сохраняет HTTP 404 для отсутствующей CMS-страницы', async () => {
    api.mockResolvedValueOnce({ page: null });
    expect(await getServerSideProps(context('samara', 'missing-page'))).toEqual(
      { notFound: true }
    );
  });

  it.each(['samara', 'togliatti'])(
    'возвращает 404 для /%s/404 без загрузки текста ошибки из CMS',
    async (city) => {
      api.mockClear();
      expect(await getServerSideProps(context(city, '404'))).toEqual({
        notFound: true,
      });
      expect(api).not.toHaveBeenCalled();
    }
  );

  it('не выдаёт ошибку API за отсутствующую страницу', async () => {
    api.mockResolvedValueOnce({ st: false });
    await expect(
      getServerSideProps(context('samara', 'legal'))
    ).rejects.toThrow('CMS API unavailable');
  });

  it('не превращает служебный info в пустую страницу с HTTP 200', async () => {
    api.mockClear();
    expect(await getServerSideProps(context('samara', 'info'))).toEqual({
      notFound: true,
    });
    expect(api).not.toHaveBeenCalled();
  });
});
