import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { api } from '@/site/shared/api/client';
import { siteApiMock } from '../shared/siteApiMock';

vi.mock('@/site/shared/api/client', () => ({
  api: vi.fn(),
  apiAddress: vi.fn(),
  endPaymentFlow: vi.fn(),
}));
vi.mock('zustand/middleware', async (original) => ({
  ...(await original<typeof import('zustand/middleware')>()),
  persist: (initializer: unknown) => initializer,
}));
vi.mock('@sentry/nextjs', () => ({
  setUser: vi.fn(),
  setTag: vi.fn(),
  setContext: vi.fn(),
}));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  setUserIdAll: vi.fn(),
}));

const request = siteApiMock(api);
const profile = useProfileStore.getState;
const user = { id: 8, mail: '', name: 'Мария', spam: 1 };
const mail = 'valid@example.org';
const failure = { st: false, transport_error: true };
const save = (changes: Partial<typeof user>) =>
  profile().updateUser('profile', 'samara', 'token', changes);

beforeEach(() => {
  vi.stubGlobal('window', { dataLayer: [] });
  useCitiesStore.setState({ thisCity: 'samara' });
  useHeaderStoreNew.setState({ token: 'token' });
  useProfileStore.setState(
    { ...useProfileStore.getInitialState(), userInfo: user },
    true
  );
  request.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('сохранение всего профиля после сбоя подтверждения', () => {
  it.each([
    [{ mail }, { name: 'Маша' }],
    [{ name: 'Маша' }, { mail }],
    [{ spam: 0 }, { mail }],
  ])('очередь сохраняет %o перед изменением %o', async (first, next) => {
    const confirmed = { ...user, ...first };
    const result = { ...confirmed, ...next };
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce(failure)
      .mockResolvedValueOnce({ user: confirmed })
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: result });
    expect(await Promise.all([save(first), save(next)])).toEqual([false, true]);
    expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
      'update_user',
      'get_my_info',
      'get_my_info',
      'update_user',
      'get_my_info',
    ]);
    expect(request).toHaveBeenNthCalledWith(
      4,
      'profile',
      expect.objectContaining({ user: JSON.stringify(result) })
    );
    expect(profile().userInfo).toEqual(result);
  });

  it.each([failure, {}, { user: { id: 8 } }])(
    'при повторном сбое %o не отправляет устаревшие поля',
    async (response) => {
      request
        .mockResolvedValueOnce({ st: true })
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(response);
      expect(await save({ mail })).toBe(false);
      expect(await save({ name: 'Маша' })).toBe(false);
      expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
        'update_user',
        'get_my_info',
        'get_my_info',
      ]);
    }
  );

  it('после неопределённого результата записи сначала запрашивает актуальные данные', async () => {
    request.mockResolvedValueOnce(failure).mockResolvedValueOnce(failure);
    expect(await save({ mail })).toBe(false);
    expect(await save({ spam: 0 })).toBe(false);
    expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
      'update_user',
      'get_my_info',
    ]);
  });

  it('при подтверждении со старым адресом чека читает профиль заново перед следующей правкой', async () => {
    const updated = { ...user, mail, spam: 0 };
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user })
      .mockResolvedValueOnce({ user: { ...user, mail } })
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: updated });
    expect(await save({ mail })).toBe(false);
    expect(await save({ spam: 0 })).toBe(true);
    expect(request).toHaveBeenNthCalledWith(
      4,
      'profile',
      expect.objectContaining({ user: JSON.stringify(updated) })
    );
  });

  it('смена сессии во время повторного чтения отменяет сохранение', async () => {
    request.mockResolvedValueOnce({ st: true }).mockResolvedValueOnce(failure);
    expect(await save({ mail })).toBe(false);
    let finish!: (response: unknown) => void;
    request.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const next = save({ name: 'Маша' });
    useHeaderStoreNew.setState({ token: 'other' });
    finish({ user: { ...user, mail } });
    expect(await next).toBe(false);
    expect(profile().userInfo).toEqual({});
    expect(request.mock.calls.map(([, data]) => data.type)).toEqual([
      'update_user',
      'get_my_info',
      'get_my_info',
    ]);
  });
});
