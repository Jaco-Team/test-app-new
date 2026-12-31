import { beforeEach, expect, it, vi } from 'vitest';
import {
  loadCatalog,
  loadFooter,
  loadLocations,
} from '../../site/shared/api/publicCityData';
import { loadHeaderCategories } from '../../site/shared/api/serverHeaderCategories';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../site/shared/api/client', () => ({ api: request }));

beforeEach(() => {
  request.mockReset().mockResolvedValue({ page: {}, main_cat: [{ id: 1 }] });
});

it('объединяет параллельные запросы меню и шапки одного города', async () => {
  const [catalog, categories] = await Promise.all([
    loadCatalog('samara'),
    loadHeaderCategories('samara'),
  ]);
  expect(request).toHaveBeenCalledTimes(1);
  expect(categories).toEqual(catalog.main_cat);
  await loadCatalog('samara');
  expect(request).toHaveBeenCalledTimes(2);
});

it('разделяет запросы по городу и назначению', async () => {
  await Promise.all([
    loadFooter('samara'),
    loadFooter('samara'),
    loadLocations('samara'),
    loadFooter('togliatti'),
    loadLocations('togliatti'),
  ]);
  expect(request).toHaveBeenCalledTimes(4);
});

it('после ошибки не сохраняет отклонённый запрос', async () => {
  request.mockRejectedValueOnce(new Error('тайм-аут'));
  await expect(loadFooter('samara')).rejects.toThrow('тайм-аут');
  await expect(loadFooter('samara')).resolves.toHaveProperty('page');
  expect(request).toHaveBeenCalledTimes(2);
});
