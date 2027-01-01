import { ssrContext, type PageApi } from './ssrContext';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const api = vi.hoisted(() => vi.fn<PageApi>());
vi.mock('@/site/shared/api/client', () => ({ api }));
vi.mock('@/site/widgets/footer/ui/Footer', () => ({ default: () => null }));
vi.mock('@/site/shared/ui/StructuredData', () => ({ default: () => null }));
vi.mock('@/site/shared/seo/structuredData', () => ({
  breadcrumbSchema: () => null,
  categoryName: () => '',
  categorySchema: () => null,
  schemaGraph: () => null,
}));
vi.mock('@/site/shared/lib/initialCatalog', () => ({
  initialCatalog: () => [],
}));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/storefront/shared/ui/Font', () => ({
  roboto: { variable: 'test' },
}));
vi.mock('@/site/entities/session', () => ({
  useHomeStore: vi.fn(),
  useCitiesStore: vi.fn(),
  useHeaderStoreNew: vi.fn(),
  useCartStore: vi.fn(),
}));
import { getServerSideProps } from '../../pages/[city]/menu/[category]';

beforeEach(() => vi.clearAllMocks());
describe('канонический маршрут каталога', () => {
  it.each([
    { city: 'samara', category: 'rolly&sa=u' },
    { city: '.well-known', category: 'assetlinks.json' },
    { city: 'wordpress', category: 'xmlrpc.php' },
  ])('отдаёт 404 до API и установки cache headers: %j', async (params) => {
    const context = ssrContext({ params });
    expect(await getServerSideProps(context)).toEqual({ notFound: true });
    expect(api).not.toHaveBeenCalled();
    expect(context.res.setHeader).not.toHaveBeenCalled();
  });
  it.each(['samara', 'togliatti'])(
    'загружает каталог %s по params, сохраняя прямые ссылки',
    async (city) => {
      api.mockImplementation(async (_module, data) => {
        if (data.type === 'get_items_cat') return { main_cat: [] };
        return {
          page: { category_id: 1 },
          cities: [],
          cats: [],
          all_items: [],
        };
      });
      const result = await getServerSideProps(
        ssrContext({
          params: { city, category: 'firmennye-rolly' },
          query: { city: '.well-known', category: 'assetlinks.json' },
        })
      );
      expect(result.props?.data1).toMatchObject({
        city,
        category: 'firmennye-rolly',
      });
      expect(api).toHaveBeenCalledWith('home', {
        type: 'get_page_info',
        catalog_mode: 'menu',
        city_id: city,
        page: 'firmennye-rolly',
      });
    }
  );

  it.each(['samara', 'togliatti'])(
    'отдаёт 404 для снятой с публикации категории /%s/menu/sushi',
    async (city) => {
      api
        .mockResolvedValueOnce({ page: null })
        .mockResolvedValueOnce({ main_cat: [] });
      const result = await getServerSideProps(
        ssrContext({
          params: { city, category: 'sushi' },
        })
      );
      expect(result).toEqual({ notFound: true });
    }
  );

  it('не подменяет ошибку загрузки категории ответом 404', async () => {
    api
      .mockResolvedValueOnce({ st: false })
      .mockResolvedValueOnce({ main_cat: [] });
    await expect(
      getServerSideProps(
        ssrContext({
          params: { city: 'samara', category: 'pizza' },
        })
      )
    ).rejects.toThrow('CMS API unavailable');
  });
});
