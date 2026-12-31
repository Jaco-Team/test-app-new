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
const original = { id: 8, mail: '', name: 'Мария', spam: 1 };
const mail = 'valid@example.org';
const save = () => profile().updateUser('profile', 'samara', 'token', { mail });

beforeEach(() => {
  vi.stubGlobal('window', { dataLayer: [] });
  useCitiesStore.setState({ thisCity: 'samara' });
  useHeaderStoreNew.setState({ token: 'token' });
  useProfileStore.setState(
    { ...useProfileStore.getInitialState(), userInfo: original },
    true
  );
  request.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Подтверждение почты для чека', () => {
  it.each([{ st: false }, { st: true, transport_error: true }, {}, null])(
    'отказ или неполный ответ %o не меняет профиль',
    async (response) => {
      request.mockResolvedValueOnce(response);
      expect(await save()).toBe(false);
      expect(profile().userInfo).toEqual(original);
      expect(request).toHaveBeenCalledExactlyOnceWith('profile', {
        type: 'update_user',
        city_id: 'samara',
        user_id: 'token',
        user: JSON.stringify({ ...original, mail }),
      });
    }
  );

  it('после обрыва требует подтверждения почты из профиля при повторе', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    expect(await save()).toBe(false);
    expect(profile().userInfo).toEqual(original);
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: original });
    expect(await save()).toBe(false);
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: { ...original, mail } });
    expect(await save()).toBe(true);
    expect(profile().userInfo.mail).toBe(mail);
  });

  it('не отправляет пустой профиль, когда его ещё не удалось загрузить', async () => {
    useProfileStore.setState({ userInfo: {} });
    request.mockResolvedValueOnce({ st: false, transport_error: true });
    expect(await save()).toBe(false);
    expect(request).toHaveBeenCalledExactlyOnceWith('profile', {
      type: 'get_my_info',
      user_id: 'token',
      city_id: 'samara',
    });
  });

  it('одновременное изменение имени не перезаписывает почту предыдущим значением', async () => {
    const confirmed = { ...original, mail };
    const renamed = { ...confirmed, name: 'Маша' };
    request
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: confirmed })
      .mockResolvedValueOnce({ st: true })
      .mockResolvedValueOnce({ user: renamed });
    const first = save();
    const next = profile().updateUser('profile', 'samara', 'token', {
      name: 'Маша',
    });
    expect(profile().userInfo).toEqual(original);
    expect(request).toHaveBeenCalledTimes(1);
    expect(await Promise.all([first, next])).toEqual([true, true]);
    expect(request).toHaveBeenNthCalledWith(
      3,
      'profile',
      expect.objectContaining({ user: JSON.stringify(renamed) })
    );
    expect(profile().userInfo).toEqual(renamed);
  });

  it.each(['аккаунт', 'город', 'повторный вход'])(
    'игнорирует ответ после смены сессии — %s',
    async (change) => {
      let finish!: (response: unknown) => void;
      request.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = resolve;
        })
      );
      const first = save();
      const second = save();
      if (change === 'аккаунт')
        useHeaderStoreNew.setState({ token: 'another' });
      if (change === 'город')
        useCitiesStore.setState({ thisCity: 'togliatti' });
      if (change === 'повторный вход') {
        useHeaderStoreNew.setState({ token: '' });
        useHeaderStoreNew.setState({ token: 'token' });
      }
      useProfileStore.setState({ userInfo: { id: 9 } });
      finish({ st: true });
      expect(await Promise.all([first, second])).toEqual([false, false]);
      expect(request).toHaveBeenCalledTimes(1);
      expect(profile().userInfo).toEqual({ id: 9 });
    }
  );
});
