import type { HeaderPorts } from './ports';
import { readInteger } from './numbers';
import { api } from '@/site/shared/api/client';
import {
  getLocalStorageItem,
  removeLocalStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import { smsResendSeconds } from '@/site/shared/lib/authRetryAfter';
import Cookies from 'js-cookie';
import type { StateCreator } from 'zustand';
import { syncSentryUser } from './status';
import type {
  Id,
  TextChange,
  AuthResult,
  AuthRequest,
  Address,
} from './contracts';

export interface HeaderState {
  city?: string;
  token_tmp?: string;
  shortName?: string;
  activePage: string;
  openCityModal: boolean;
  openAuthModal: boolean;
  openBasket: boolean;
  errTextAuth: string;
  token: string;
  errTitle: string;
  errText1: string;
  errText2: string;
  is_sms: boolean | Id;
  typeLogin: string;
  userName: string;
  authSession: number;
  authRetryAt: number;
  canChooseAuthChannel: boolean;
  authCodeRequest: symbol | null;
  recoveryResetToken: string;
  authIntent: 'register' | 'recovery';
  setAuthIntent(authIntent: 'register' | 'recovery'): void;
  loginLogin: string;
  openCityModalList: boolean;
  openModalAlert: boolean;
  textAlert: string;
  statusAlert: boolean;
  isAuth: 'none' | 'auth' | false;
  sessionCheck: 'initial' | 'checking' | 'unavailable' | 'expired' | 'ready';
  sessionRequest: symbol | null;
  yandexAuthLink: string;
  openModalSelectAddress: boolean;
  chooseAddrStreet: Address[];
  isShowLoad: boolean;
  showClosePoint: boolean;
  YToken: string;
  checkSpam: boolean;
  typeAuth: string;
  authCodeNotice: 'sms_fallback' | 'delivery_uncertain' | null;
  saveYToken(token: string): void;
  setCheckSpam(is_spam: boolean): void;
  setShowClosePoint(type: boolean): void;
  showLoad(is_show?: boolean): void;
  setActiveModalSelectAddress(
    active: boolean,
    chooseAddrStreet?: Address[]
  ): void;
  setActiveModalAlert(
    active: boolean,
    textAlert?: string,
    statusAlert?: boolean
  ): void;
  setActivePage(page: string): void;
  setActiveModalCityList(active: boolean): void;
  setActiveModalCity(active: boolean): void;
  setActiveModalAuth(active: boolean): void;
  navigate(typeLogin: string): void;
  closeModalAuth(): void;
  changeLogin(event: TextChange): void;
  acceptAuth(result: AuthResult, screen: string): void;
  checkCode(code: string): Promise<boolean>;
  signOut(city?: string): void;
  logIn(password?: string): Promise<void>;
  checkToken(): Promise<void>;
  formatDate(date: Date): string;
  requestAuthCode(data: AuthRequest): Promise<boolean>;
  createProfile(token?: string, deliveryChannel?: string): Promise<boolean>;
  sendRecoveryCode(options?: {
    deliveryChannel?: string;
    captchaToken?: string;
  }): Promise<boolean>;
  checkRecoveryCode(code: string): Promise<boolean>;
  setRecoveryPwd(password: string): Promise<boolean>;
  getYandexLinkAuth(city: string): Promise<string>;
  yandexAuthCheck(code: string): Promise<void>;
  setActiveBasket(active: boolean): void;
  setNameUser(name?: string): string;
}

// Телефон из маски «8 (000) 000-00-00» → «80000000000».
const authNumber = (value = '') => String(value).replace(/[\s()_-]/g, '');

const signedIn = {
  isAuth: 'auth',
  sessionCheck: 'ready',
  sessionRequest: null,
} as const;

// Код и OAuth нельзя обменивать второй раз. Проверяем только уже сохранённую сессию.
async function reconcileLogin(
  get: () => HeaderState,
  session: number,
  message: string
) {
  const previous = get().token;
  await get().checkToken();
  if (get().authSession !== session) return false;
  if (!previous && get().token && get().isAuth === 'auth') {
    get().closeModalAuth();
    return true;
  }
  get().setActiveModalAlert(true, message, false);
  return false;
}

export function createHeaderModel(
  stores: HeaderPorts
): StateCreator<HeaderState> {
  return (set, get) => ({
    activePage: '',
    openCityModal: false,
    openAuthModal: false,
    openBasket: false,

    errTextAuth: '',
    token: '',

    errTitle: '',
    errText1: '',
    errText2: '',

    is_sms: true,

    typeLogin: 'start',
    userName: '',
    authSession: 0,
    authRetryAt: 0,
    canChooseAuthChannel: false,
    authCodeRequest: null,
    recoveryResetToken: '',
    // 'recovery' | 'register': общий сценарий «сначала код, потом пароль» (восстановление и регистрация).
    authIntent: 'recovery',
    setAuthIntent: (authIntent) => set({ authIntent }),

    loginLogin: '',

    openCityModalList: false,

    openModalAlert: false,
    textAlert: '',
    statusAlert: false,

    isAuth: 'none',
    sessionCheck: 'initial',
    sessionRequest: null,

    yandexAuthLink: '',

    openModalSelectAddress: false,
    chooseAddrStreet: [],

    isShowLoad: false,

    showClosePoint: false,

    YToken: '',

    checkSpam: false,
    typeAuth: 'sms',
    authCodeNotice: null,

    saveYToken(token) {
      set({ YToken: token });
    },

    setCheckSpam(is_spam) {
      set({ checkSpam: is_spam });
    },

    setShowClosePoint: (type) => {
      set({ showClosePoint: type });
    },

    showLoad: (is_show) => {
      set({
        isShowLoad: is_show,
      });
    },

    // открытие/закрытие модалки выбора адреса доставки при условии что есть два и более похожих адреса
    setActiveModalSelectAddress: (active, chooseAddrStreet) => {
      set({ openModalSelectAddress: active, chooseAddrStreet });
    },

    // открытие/закрытие модалки вывода сообщения на клиенте
    setActiveModalAlert: (active, textAlert, statusAlert) => {
      set({ openModalAlert: active, textAlert, statusAlert });
    },

    setActivePage: (page) => {
      set({ activePage: page });
    },

    // открытие меню со списком городов
    setActiveModalCityList: (active) => {
      set({ openCityModalList: active });
    },

    // открытие меню с выбором города
    setActiveModalCity: (active) => {
      set({ openCityModal: active });
    },

    // открытие модального окна формы авторизации
    setActiveModalAuth: (active) => {
      set({
        openAuthModal: active,
        authSession: get().authSession + 1,
        authRetryAt: 0,
        authCodeNotice: null,
        canChooseAuthChannel: false,
        authCodeRequest: null,
        recoveryResetToken: '',
        errTextAuth: '',
        typeLogin: 'start',
        loginLogin: '',
      });
    },

    navigate: (typeLogin) => {
      set({ typeLogin, errTextAuth: '', authCodeRequest: null });
    },

    closeModalAuth: () => get().setActiveModalAuth(false),

    // изменение/введение логина/телефона
    changeLogin: (event) => {
      let data = event.target.value;

      if (readInteger(data[0]) == 9) {
        //data = data.slice(1);
        data = '8' + data;
      }

      if (data[0] == '+' && readInteger(data[1]) === 7) {
        data = data.slice(2);
        data = '8' + data;
      }

      if (readInteger(data[0]) === 7) {
        data = data.slice(1);
        data = '8' + data;
      }

      if (authNumber(data) !== authNumber(get().loginLogin)) {
        set({
          loginLogin: data,
          canChooseAuthChannel: false,
          authCodeRequest: null,
        });
      } else {
        set({ loginLogin: data });
      }
    },

    // Код и пароль остаются в форме. В хранилище попадает только ответ активного окна.
    acceptAuth: (result, screen) => {
      if (!result.token) return;
      if (screen === 'resetDone') get().navigate(screen);
      else get().closeModalAuth();
      set({
        token: result.token,
        userName: get().setNameUser(result.name),
        ...signedIn,
        errTextAuth: '',
        recoveryResetToken: '',
        ...(screen === 'start' ? { is_sms: result.is_sms } : {}),
      });
      if (typeof window !== 'undefined') {
        setLocalStorageItem('token', result.token);
        Cookies.set('token', result.token, { expires: 60 });
        if (screen === 'start')
          stores.profile.getState().saveUserActions('user_log_in', '');
      }
    },

    checkCode: async (code) => {
      const { authSession, loginLogin } = get();
      const result = await api('auth', {
        type: 'check_profile' as const,
        number: authNumber(loginLogin),
        cod: code,
        ...(Cookies.get('isSpecialUser') ? { isSpecialUser: true } : {}),
      });
      if (get().authSession !== authSession) return false;
      if (result?.transport_error) {
        return reconcileLogin(
          get,
          authSession,
          'Не удалось подтвердить вход. Запросите новый код.'
        );
      }
      if (result?.st === false || !result?.token) {
        const message = result?.text || 'Код не подходит. Попробуйте ещё раз.';
        set({ errTextAuth: message });
        get().setActiveModalAlert(true, message, false);
        return false;
      }
      get().acceptAuth(result, 'loginCode');
      return true;
    },

    signOut: (city) => {
      stores.profile.getState().saveUserActions('user_log_out', '');
      syncSentryUser(null, city);

      removeLocalStorageItem('token');
      Cookies.remove('token');

      //window.location.href = '/' + city;

      set({
        isAuth: false,
        token: '',
        userName: '',
        shortName: '',
        loginLogin: '',
        authSession: get().authSession + 1,
        sessionCheck: 'ready',
        sessionRequest: null,
      });
    },

    logIn: async (password) => {
      const { authSession, loginLogin } = get();
      const result = await api('auth', {
        type: 'site_login' as const,
        number: authNumber(loginLogin),
        pwd: password,
      });
      if (get().authSession !== authSession) return;
      if (result?.transport_error) {
        await reconcileLogin(
          get,
          authSession,
          'Не удалось подтвердить вход. Попробуйте войти ещё раз.'
        );
        return;
      }
      if (result?.st === false || !result?.token) {
        const message = result?.text || 'Не удалось войти в аккаунт.';
        set({ errTextAuth: message });
        get().setActiveModalAlert(true, message, false);
        return;
      }
      get().acceptAuth(result, 'start');
    },

    checkToken: async () => {
      if (typeof window !== 'undefined') {
        const token_session = getLocalStorageItem('token_tmp');

        if (token_session && token_session.length > 0) {
          const this_date = get().formatDate(new Date());

          const [, , date] = token_session.split('_');

          if (this_date !== date) {
            const ses_token =
              'session_' +
              Math.random().toString(36).substr(2, 16) +
              '_' +
              this_date;

            setLocalStorageItem('token_tmp', ses_token);
          }
        } else {
          const date = get().formatDate(new Date());

          const ses_token =
            'session_' + Math.random().toString(36).substr(2, 16) + '_' + date;

          setLocalStorageItem('token_tmp', ses_token);
        }

        const token = getLocalStorageItem('token') || Cookies.get('token');
        const previous = get().token;
        const request = Symbol();
        if (previous && previous !== token) {
          syncSentryUser(null, stores.cities.getState().thisCity);
          set({
            token: '',
            isAuth: 'none',
            userName: '',
            shortName: '',
            loginLogin: '',
            authSession: get().authSession + 1,
            sessionCheck: 'checking',
          });
        }
        if (!token) {
          set({ sessionCheck: 'ready', sessionRequest: null });
          return;
        }
        set({ sessionCheck: 'checking', sessionRequest: request });
        const json = await api('auth', { type: 'check_token', token }).catch(
          () => null
        );
        // Пользователь мог выйти или войти заново до ответа сервера.
        if (
          get().sessionRequest !== request ||
          (getLocalStorageItem('token') || Cookies.get('token')) !== token
        )
          return;
        if (
          !json ||
          json.transport_error ||
          (json.st !== false &&
            (!json.user ||
              typeof json.user !== 'object' ||
              Array.isArray(json.user)))
        ) {
          set({ sessionCheck: 'unavailable', sessionRequest: null });
          return;
        }
        if (json.st === false || !json.user) {
          removeLocalStorageItem('token');
          Cookies.remove('token');
          syncSentryUser(null, stores.cities.getState().thisCity);
          if (!get().token) {
            // При первом открытии страницы токен ещё не был записан в хранилище приложения.
            stores.expireAccount(token);
          }
          set({
            isAuth: 'none',
            token: '',
            userName: '',
            shortName: '',
            loginLogin: '',
            sessionCheck: 'expired',
            sessionRequest: null,
          });
          return;
        }
        set({
          token,
          userName: get().setNameUser(json.user.name),
          shortName: json.user.name?.substring(0, 1).toUpperCase() ?? '',
          ...signedIn,
        });
        stores.profile.getState().setUser(json.user);
        if (previous !== token) stores.cart.getState().restoreOwnedCheckout();
        setLocalStorageItem('token', token);
        Cookies.set('token', token, { expires: 60 });
      }
    },

    formatDate(date) {
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      return date.getFullYear() + '-' + month + '-' + day;
    },

    requestAuthCode: async (data) => {
      if (get().authCodeRequest) {
        return false;
      }

      // Ответ от прежнего номера или уже закрытой формы не меняет текущий экран.
      const request = Symbol();
      set({ authCodeRequest: request });

      try {
        const json = await api('auth', data);

        if (get().authCodeRequest !== request) {
          return false;
        }

        const uncertainSms =
          json?.error_code === 'delivery_uncertain' && json.type === 'sms';
        if (json?.st === true || json?.code_sent === true || uncertainSms) {
          const seconds = smsResendSeconds(json);
          const channel = String(
            json.type || data.delivery_channel
          ).toLowerCase();
          set({
            canChooseAuthChannel: true,
            authCodeNotice: uncertainSms
              ? 'delivery_uncertain'
              : channel === 'voice' && json.sms_fallback === true
                ? 'sms_fallback'
                : null,
            typeAuth:
              channel === 'flashcall' || channel === 'auto' ? 'voice' : channel,
            errTextAuth: '',
            errTitle: '',
            errText1: '',
            errText2: '',
            authRetryAt: Date.now() + seconds * 1000,
            recoveryResetToken: '',
          });
          return true;
        }

        if (json?.channel_selection_required === true) {
          set({ canChooseAuthChannel: true });
          if (json.error_code === 'delivery_channel_required') {
            return false;
          }
        }

        const message =
          json?.text || 'Не удалось получить код. Попробуйте позже.';
        set({ errTextAuth: message });
        get().setActiveModalAlert(true, message, false);
        return false;
      } catch {
        if (get().authCodeRequest === request) {
          get().setActiveModalAlert(
            true,
            'Проверьте соединение и попробуйте ещё раз.',
            false
          );
        }
        return false;
      } finally {
        if (get().authCodeRequest === request) {
          set({ authCodeRequest: null });
        }
      }
    },

    createProfile: (token, deliveryChannel = 'auto') =>
      get().requestAuthCode({
        type: 'create_profile' as const,
        number: authNumber(get().loginLogin),
        delivery_channel: deliveryChannel,
        ...(token ? { token } : {}),
        ...(Cookies.get('isSpecialUser') ? { isSpecialUser: true } : {}),
      }),

    // Восстановление пароля «сначала код, потом пароль», шаг 1: код без пароля.
    sendRecoveryCode: async ({
      deliveryChannel = 'auto',
      captchaToken,
    } = {}) => {
      const sent = await get().requestAuthCode({
        type: 'sendsmsrp' as const,
        number: authNumber(get().loginLogin),
        delivery_channel: deliveryChannel,
        ...(captchaToken ? { token: captchaToken } : {}),
        ...(get().authIntent === 'register' ? { intent: 'register' } : {}),
      });

      if (sent) {
        get().navigate('resetCode');
      }

      return sent;
    },

    // Шаг 2: проверяем код, пароль не меняется; бэкенд выдаёт одноразовый reset_token.
    checkRecoveryCode: async (code) => {
      const { authSession } = get();
      const res = await api('auth', {
        type: 'check_recovery_code' as const,
        number: authNumber(get().loginLogin),
        cod: code,
        ...(get().authIntent === 'register' ? { intent: 'register' } : {}),
      });

      if (get().authSession !== authSession) return false;
      if (res?.st === true && res?.reset_token) {
        set({ errTextAuth: '', recoveryResetToken: res.reset_token });
        get().navigate('resetNewPwd');

        return true;
      }

      const message = res?.text || 'Код не подходит. Попробуйте ещё раз.';
      set({ errTextAuth: message });
      get().setActiveModalAlert(true, message, false);

      return false;
    },

    // Шаг 3: сохраняем новый пароль и входим в аккаунт.
    setRecoveryPwd: async (password) => {
      const { authSession } = get();
      const data = {
        type: 'set_recovery_pwd' as const,
        number: authNumber(get().loginLogin),
        reset_token: get().recoveryResetToken,
        pwd: password,
        ...(get().authIntent === 'register' ? { intent: 'register' } : {}),
        ...(Cookies.get('isSpecialUser') ? { isSpecialUser: true } : {}),
      };

      const res = await api('auth', data);

      if (get().authSession !== authSession) return false;
      if (res?.st !== true || !res.token) {
        const message = res?.text || 'Не удалось сохранить пароль.';
        set({ errTextAuth: message });
        get().setActiveModalAlert(true, message, false);

        if (String(message).includes('Запросите код')) {
          set({ recoveryResetToken: '' });
          get().navigate(
            get().authIntent === 'register' ? 'create' : 'resetPWD'
          );
        }

        return false;
      }

      get().acceptAuth(res, 'resetDone');
      return true;
    },

    getYandexLinkAuth: async (city) => {
      const data = {
        type: 'getYaLinkAuth' as const,
        city: city,
      };

      const json = await api('auth', data);
      const link = typeof json?.link === 'string' ? json.link.trim() : '';

      set({
        yandexAuthLink: link,
      });

      return link;
    },

    yandexAuthCheck: async (code) => {
      const { authSession, token } = get();
      const isSpecialUser = Cookies.get('isSpecialUser');

      const data = {
        type: 'checkAuthYandex' as const,
        code,
        ...(isSpecialUser ? { isSpecialUser: true } : {}),
      };

      const json = await api('auth', data);
      if (get().authSession !== authSession || get().token !== token) return;

      if (json?.transport_error) {
        await reconcileLogin(
          get,
          authSession,
          'Не удалось подтвердить вход. Войдите через Яндекс заново.'
        );
        return;
      }
      if (json?.st === false) {
        get().setActiveModalAlert(true, json?.text, false);
      } else {
        if (json?.st === true && json.token) {
          set({
            token: json?.token,
            userName: get().setNameUser(json?.name),
            ...signedIn,
          });

          if (typeof window !== 'undefined') {
            setLocalStorageItem('token', json?.token);
            Cookies.set('token', json?.token, { expires: 60 }); //expires 7 days
          }
        }
      }
    },

    // открытие/закрытие корзины на главное странице
    setActiveBasket: (active) => {
      if (!active) {
        set({ openBasket: active });
      } else {
        set({ openBasket: active });
      }
    },

    // определение инициалов из имени клиента при авторизации
    setNameUser: (name) => {
      let userName = '';

      if (name) {
        const nameSplit = name.split(' ');

        if (nameSplit.length === 0) {
          return name;
        }

        if (nameSplit.length === 1) {
          //userName = nameSplit[0][0].toUpperCase() + nameSplit[0][1].toUpperCase()
          userName = nameSplit[0].toUpperCase();
        }

        if (nameSplit.length > 1 && nameSplit[0] != '' && nameSplit[1] != '') {
          userName =
            nameSplit[0][0].toUpperCase() + nameSplit[1][0].toUpperCase();
        }
      }

      return userName;
    },
  });
}
