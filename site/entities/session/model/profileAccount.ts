import { api } from '@/site/shared/api/client';
import { setUserIdAll } from '@/site/shared/analytics/metrika';
import { readInteger } from './numbers';
import { syncSentryUser } from './status';
import type { AccountPorts } from './ports';
import type { ProfileActionContext, ProfileState } from './profile';

export function createProfileAccount({
  set,
  get,
  stores,
  isCurrentSession,
}: ProfileActionContext<AccountPorts>) {
  let profileUpdate: { revision: number; result: Promise<boolean> } | undefined;
  let profileRequest:
    { token: string; city: string; promise: Promise<void> } | undefined;
  let promoRevision = 0;

  const actions = {
    // открытие/закрытие модалки в Профиле в мобильной версии
    setActiveProfileModal: (active, modalName) => {
      set({ openModalProfile: active, modalName });
    },

    // открытие/закрытие модалки в Аккаунте для выбора цвета или выхода из Аккаунта в мобильной версии
    setActiveAccountModal: (active, modalName) => {
      set({ openModalAccount: active, modalName });
    },

    clearSecurityNotice: () => {
      set({
        securityNotice: null,
        securityNoticeUserId: null,
      });
    },

    markSecurityNoticeRead: (noticeId, userId) => {
      const currentNotice = get().securityNotice;
      const currentNoticeId = String(currentNotice?.id || '');
      const currentUserId = String(get().securityNoticeUserId || '');

      if (
        currentNoticeId !== String(noticeId || '') ||
        currentUserId !== String(userId || '')
      ) {
        return;
      }

      set({
        securityNotice: {
          ...currentNotice,
          pending: false,
        },
      });
    },

    // изменение цвета в Аккаунте
    setAccountColor: (colorAccount) => {
      set({ colorAccount });
    },

    getPromoList: async (this_module, city, userToken) => {
      if (!isCurrentSession(userToken, city)) return;
      const revision = ++promoRevision;
      const data = {
        type: 'get_my_promos' as const,
        city_id: city,
        user_id: userToken,
      };

      const json = await api(this_module, data);

      if (
        revision !== promoRevision ||
        !isCurrentSession(userToken, city) ||
        json?.st === false
      )
        return;
      set({
        promoListActive: Array.isArray(json?.active_list)
          ? json.active_list
          : [],
        promoListOld: Array.isArray(json?.old_list) ? json.old_list : [],
        city,
      });
    },
    getUserInfo: (this_module, city, userID, force = false) => {
      if (!userID || !isCurrentSession(userID, city)) return Promise.resolve();
      if (
        !force &&
        profileRequest?.token === userID &&
        profileRequest.city === city
      )
        return profileRequest.promise;

      const session = get().sessionRevision;
      const promise = Promise.resolve(
        api(this_module, {
          type: 'get_my_info',
          city_id: city,
          user_id: userID,
        })
      )
        .then((json) => {
          if (
            profileRequest?.promise !== promise ||
            !isCurrentSession(userID, city) ||
            json?.st === false ||
            json?.transport_error ||
            !json?.user
          )
            return;
          const uid = json.user.id;
          set({
            shortName: json.user.name?.substring(0, 1).toUpperCase() ?? '',
            userInfo: json.user,
            profileNeedsRefresh: false,
            streets: json.streets ?? [],
            city,
            securityNotice: json.security_notice ?? null,
            securityNoticeUserId: uid ?? null,
          });

          const stillCurrent = () =>
            get().sessionRevision === session &&
            isCurrentSession(userID, city) &&
            get().userInfo.id === uid;
          if (!stillCurrent()) return;
          syncSentryUser(json.user, city);
          if (uid && typeof window !== 'undefined') {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ event: 'userId', user_id: String(uid) });
            setUserIdAll(uid, stillCurrent);
          }
        })
        .finally(() => {
          if (profileRequest?.promise === promise) profileRequest = undefined;
        });
      profileRequest = { token: userID, city, promise };
      return promise;
    },

    getCountPromos_Orders: (city, { force = false } = {}) => {
      const token = stores.header.getState().token;
      if (
        !token ||
        (!force &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden')
      )
        return Promise.resolve();
      city ??= stores.cities.getState().thisCity ?? undefined;
      if (!city || !isCurrentSession(token, city)) return Promise.resolve();
      const pending = get().countsPending;
      if (!force && pending?.token === token && pending?.city === city)
        return pending.promise;
      const key = Symbol();
      const promise = (async () => {
        try {
          const json = await api('zakazy', {
            type: 'get_my_count_orders_promos' as const,
            city_id: city,
            user_id: token,
          });
          if (
            stores.header.getState().token !== token ||
            get().countsPending?.key !== key ||
            stores.cities.getState().thisCity !== city ||
            json?.st === false
          )
            return;
          const promo = readInteger(json?.count_promo, 10);
          const orders = readInteger(json?.count_orders, 10);
          if (Number.isFinite(promo) && Number.isFinite(orders))
            set({ count_promo: promo, count_orders: orders });
        } catch {
          // Сбой фонового счётчика не должен прерывать работу страницы.
        } finally {
          if (get().countsPending?.key === key) set({ countsPending: null });
        }
      })();
      set({ countsPending: { key, token, city, promise } });
      return promise;
    },

    setUser: (user) => {
      syncSentryUser(user, get().city);

      set({
        // shortName: user?.name?.substring(0, 1) + user?.fam?.substring(0, 1),
        shortName: user?.name?.substring(0, 1),
        userInfo: user,
        securityNotice: null,
        securityNoticeUserId: null,
      });
    },

    // API принимает профиль целиком. Следующее изменение отправляем уже
    // поверх подтверждённых данных, чтобы не затереть соседнее поле.
    updateUser: (this_module, city, userToken, changes = {}) => {
      const revision = get().sessionRevision;
      const current = () =>
        get().sessionRevision === revision && isCurrentSession(userToken, city);
      const previous =
        profileUpdate?.revision === revision ? profileUpdate.result : undefined;
      const result = (async () => {
        if (previous) await previous;
        if (!current()) return false;
        const needsRefresh = () =>
          get().profileNeedsRefresh ||
          !get().userInfo.id ||
          get().userInfo.spam === undefined;
        if (needsRefresh()) {
          await get().getUserInfo(this_module, city, userToken);
          if (!current() || needsRefresh()) return false;
        }
        const user = { ...get().userInfo, ...changes };
        const response = await api(this_module, {
          type: 'update_user',
          city_id: city,
          user_id: userToken,
          user: JSON.stringify(user),
        }).catch(() => null);
        if (!current() || (response?.st === false && !response.transport_error))
          return false;
        // Запись могла пройти даже при обрыве связи. До нового чтения нельзя
        // отправлять старую копию профиля вместе со следующей правкой.
        profileRequest = undefined;
        set({ profileNeedsRefresh: true });
        if (response?.st !== true || response.transport_error) return false;
        await get().getUserInfo(this_module, city, userToken, true);
        if (!current() || needsRefresh()) return false;
        const saved = get().userInfo;
        const confirmed =
          String(saved.id) === String(user.id) &&
          (changes.mail == null ||
            (saved.mail ?? '').trim() === changes.mail) &&
          (changes.name == null || saved.name === changes.name) &&
          (changes.spam == null ||
            Number(saved.spam) === Number(changes.spam)) &&
          (changes.date_bir_full == null ||
            saved.date_bir_full === changes.date_bir_full);
        if (!confirmed) set({ profileNeedsRefresh: true });
        return confirmed;
      })()
        .catch(() => false)
        .finally(() => {
          if (profileUpdate?.result === result) profileUpdate = undefined;
        });
      profileUpdate = { revision, result };
      return result;
    },
  } satisfies Partial<ProfileState>;

  return {
    actions,
    invalidate() {
      profileRequest = undefined;
      profileUpdate = undefined;
      promoRevision++;
    },
  };
}
