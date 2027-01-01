import { afterEach, describe, expect, it, vi } from 'vitest';
import { ssrContext, type PageApi } from './ssrContext';
import { getServerSideProps as root } from '@/pages/index';
import { getServerSideProps as xml } from '@/pages/sitemap.xml';
import { getServerSideProps as home } from '@/pages/[city]/index';
import { getServerSideProps as menu } from '@/pages/[city]/menu';
import { getServerSideProps as category } from '@/pages/[city]/menu/[category]';
import { getServerSideProps as text } from '@/pages/[city]/[page]';
import { getServerSideProps as promotions } from '@/pages/[city]/akcii';
import { getServerSideProps as promotion } from '@/pages/[city]/akcii/[name]';
import { getServerSideProps as about } from '@/pages/[city]/about';
import { getServerSideProps as contacts } from '@/pages/[city]/contacts';
import { getServerSideProps as sitemap } from '@/pages/[city]/sitemap/index';
import { getServerSideProps as cart } from '@/pages/[city]/cart';
import { getServerSideProps as orders } from '@/pages/[city]/zakazy';
import { loadCityPage } from '@/site/pages/city/api/loadCityPage';

const api = vi.hoisted(() => vi.fn<PageApi>());
vi.mock('@/site/shared/api/client', () => ({ api }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/site/widgets/footer/ui/Footer', () => ({ default: () => null }));
vi.mock('@/site/shared/api/serverHeaderCategories', () => ({
  loadHeaderCategories: async () => [],
}));

afterEach(() => {
  vi.unstubAllGlobals();
  api.mockReset();
});

const cityPages = {
  home,
  menu,
  category,
  about,
  contacts,
  promotions,
  promotion,
  text,
  sitemap,
  cart,
  orders,
};

const unavailable = { st: false, transport_error: true };
const publicCache = 'public, s-maxage=60, stale-while-revalidate=60';

describe.each(['samara', 'togliatti'])('ответы страниц города %s', (city) => {
  function context() {
    return ssrContext({
      params: { city, page: 'legal', category: 'rolly', name: 'sale' },
    });
  }

  it.each(Object.entries(cityPages))(
    '%s различает недоступность CMS и снятую страницу, обе без кэширования',
    async (_name, load) => {
      for (const data of [
        unavailable,
        { transport_error: true },
        {},
        { page: null },
      ]) {
        api.mockResolvedValue(data);
        const ctx = context();
        if ('page' in data) {
          expect(await load(ctx)).toEqual({ notFound: true });
        } else {
          await expect(load(ctx)).rejects.toThrow('CMS API unavailable');
        }
        expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
        expect(ctx.res.setHeader).not.toHaveBeenCalledWith(
          'Cache-Control',
          publicCache
        );
      }
    }
  );

  it.each(['account', 'address', 'profile', 'promokody', 'document'] as const)(
    'не перенаправляет /%s на главную при сбое CMS',
    async (section) => {
      api.mockResolvedValue(unavailable);
      const ctx = context();
      await expect(loadCityPage(ctx, section)).rejects.toThrow(
        'CMS API unavailable'
      );
      expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
    }
  );

  it.each([
    { load: sitemap, action: 'get_sitemap' },
    { load: sitemap, action: 'get_banners' },
    { load: promotions, action: 'get_banners' },
    { load: promotion, action: 'get_banner_one' },
  ])(
    'не выдаёт сбой $action за пустой список или редирект',
    async ({ load, action }) => {
      api.mockImplementation(async (_module, request) => {
        if (request.type === action) return unavailable;
        return { page: {}, pages: [], category: [], banners: [] };
      });
      const ctx = context();
      await expect(load(ctx)).rejects.toThrow('CMS API unavailable');
      expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
    }
  );

  it.each(['payment_return', 'sbp_return'])(
    'отдаёт страницу с обработчиком %s без редиректа и публичного кэша',
    async (flag) => {
      const query = { city, [flag]: '1', point_id: '7', order_id: '10' };
      const resolvedUrl = `/${city}/zakazy?${flag}=1&order_id=10&point_id=7`;
      for (const data of [
        unavailable,
        { page: null },
        new Error('timeout'),
        { page: { title: 'История' } },
      ]) {
        if (data instanceof Error) api.mockRejectedValue(data);
        else api.mockResolvedValue(data);
        const ctx = ssrContext({ query, resolvedUrl });
        const result = await orders(ctx);
        expect(result).toMatchObject({
          props: { data1: { city, page: { title: expect.any(String) } } },
        });
        expect(result).not.toHaveProperty('redirect');
        expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
        expect(ctx.resolvedUrl).toBe(resolvedUrl);
        expect(JSON.stringify(result)).not.toContain('order_id');
      }
    }
  );

  it('включает общий кэш только после успешной загрузки', async () => {
    const ctx = context();
    api.mockImplementation(async () => {
      expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
      return { page: { title: 'Компания' } };
    });
    expect(await about(ctx)).toHaveProperty('props');
    expect(ctx.res.getHeader('Cache-Control')).toBe(publicCache);
  });

  it('не кэширует сбой дополнительного запроса подвала', async () => {
    api.mockResolvedValueOnce({ page: {} }).mockResolvedValueOnce(unavailable);
    const ctx = context();
    expect(await about(ctx)).toHaveProperty('props');
    expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
  });
});

it('не кэширует отказ CMS на странице выбора города', async () => {
  api.mockResolvedValue(unavailable);
  const ctx = ssrContext();
  await expect(root(ctx)).rejects.toThrow('CMS API unavailable');
  expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
});

it('не кэширует ошибку хранилища XML-карты сайта', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 503 }))
  );
  const ctx = ssrContext();
  await xml(ctx);
  expect(ctx.res.statusCode).toBe(502);
  expect(ctx.res.getHeader('Cache-Control')).toBe('no-store');
});
