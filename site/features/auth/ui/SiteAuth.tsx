import { useEffect, useRef, useState, type ErrorInfo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { InvisibleSmartCaptchaProps } from '@yandex/smart-captcha';
import { useHeaderStoreNew } from '@/site/entities/session';
import { trackAuthClientEvent } from '@/site/shared/api/client';
import { trackUmami } from '@/site/shared/analytics/umami';
import { importWithRetry } from '@/site/shared/lib/importWithRetry';
import {
  AuthView,
  type AuthModel,
} from '@/storefront/features/auth/ui/auth-modal/AuthView';
import {
  authValidity,
  type AuthIntent,
  type AuthStage,
  type DeliveryChannel,
} from '@/storefront/features/auth/model/authForm';

const InvisibleSmartCaptcha = dynamic<InvisibleSmartCaptchaProps>(
  () =>
    importWithRetry(
      () =>
        import('@yandex/smart-captcha').then(
          (mod) => mod.InvisibleSmartCaptcha
        ),
      { retries: 1, delayMs: 600 }
    ),
  { ssr: false }
);
const captchaKey = process.env.NEXT_PUBLIC_SMARTCAPTCHA_SITE_KEY || '';
const phoneScreen = {
  start: 'start',
  register: 'create',
  recovery: 'resetPWD',
  loginSMS: 'loginSMS',
};
const stages: Record<string, AuthStage> = {
  loginCode: 'code',
  resetCode: 'code',
  resetNewPwd: 'password',
  resetDone: 'done',
};

export interface SiteAuthProps {
  city: string;
  screen: string;
  onRetry: () => void;
  onError: (error: Error, info: ErrorInfo) => void;
}

export default function SiteAuth({
  city,
  screen,
  onError,
  onRetry,
}: SiteAuthProps) {
  const [phone, canChoose, authIntent, typeAuth, notice, error] =
    useHeaderStoreNew((state) => [
      state.loginLogin,
      state.canChooseAuthChannel,
      state.authIntent,
      state.typeAuth,
      state.authCodeNotice,
      state.openModalAlert,
    ]);
  const {
    navigate,
    setActiveModalAlert,
    closeModalAuth,
    changeLogin,
    logIn,
    createProfile,
    setAuthIntent,
    sendRecoveryCode,
    checkCode,
    checkRecoveryCode,
    setRecoveryPwd,
  } = useHeaderStoreNew.getState();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [visible, setVisible] = useState(false);
  const [consent, setConsent] = useState(false);
  const [offer, setOffer] = useState(false);
  const [selected, setChannel] = useState<DeliveryChannel | null>(null);
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState(false);
  const pending = useRef(false);
  const waitingForCaptcha = useRef(false);
  const stage = stages[screen] ?? 'phone';
  const intent: AuthIntent =
    screen === 'start'
      ? 'start'
      : screen === 'create'
        ? 'register'
        : screen === 'resetPWD'
          ? 'recovery'
          : screen.startsWith('login')
            ? 'loginSMS'
            : authIntent;
  const channel = canChoose ? selected : 'auto';
  const validity = authValidity(
    intent,
    phone,
    password,
    repeat,
    channel,
    consent,
    offer
  );

  useEffect(() => {
    if (stage === 'code')
      trackAuthClientEvent('otp_screen_opened', {
        screen: 'otp',
        number: phone,
      });
  }, [stage, phone]);

  function changeIntent(next: AuthIntent) {
    if (pending.current) return;
    setPassword('');
    setRepeat('');
    setVisible(false);
    setConsent(false);
    setOffer(false);
    setChannel(null);
    navigate(phoneScreen[next]);
  }

  function alertUser(text: string) {
    setActiveModalAlert(true, text, false);
  }

  // Enter и последняя цифра кода могут сработать ещё до обновления disabled.
  async function request(action: () => Promise<unknown>) {
    if (pending.current) return;
    const session = useHeaderStoreNew.getState().authSession;
    pending.current = true;
    setBusy(true);
    try {
      await action();
    } catch {
      if (session === useHeaderStoreNew.getState().authSession) {
        alertUser('Проверьте соединение и попробуйте ещё раз.');
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function sendCode(token = '') {
    if (!channel || intent === 'start') return;
    void request(async () => {
      if (intent === 'loginSMS') {
        trackAuthClientEvent('phone_submitted', {
          screen: 'login_sms',
          number: phone,
        });
        if (await createProfile(token, channel)) navigate('loginCode');
      } else {
        setAuthIntent(intent);
        await sendRecoveryCode({
          deliveryChannel: channel,
          captchaToken: token,
        });
      }
    });
  }

  function submit() {
    if (busy || error || pending.current) return;
    if (stage === 'password' || validity.start) {
      if (stage === 'password') {
        if (password.length < 6)
          return alertUser('Пароль должен содержать минимум 6 символов');
        if (repeat !== password) return alertUser('Пароли не совпадают');
      } else if (!validity.validCredentials) {
        return alertUser(
          'Укажите телефон и пароль (минимум 5 символов, без пробелов)'
        );
      }
      void request(() =>
        stage === 'password' ? setRecoveryPwd(password) : logIn(password)
      );
    } else if (channel) {
      if (!validity.canSend) {
        return alertUser(
          validity.register
            ? 'Укажите номер телефона и подтвердите согласия'
            : 'Укажите номер телефона'
        );
      }
      if (!captchaKey) return sendCode();
      waitingForCaptcha.current = true;
      setCaptcha(true);
    }
  }

  function finishCaptcha(token?: string, failure?: string) {
    if (!waitingForCaptcha.current) return;
    waitingForCaptcha.current = false;
    setCaptcha(false);
    if (intent === 'loginSMS' && (token || failure)) {
      trackAuthClientEvent(failure ? 'captcha_error' : 'captcha_solved', {
        screen: 'login_sms',
        number: phone,
        reason: failure,
        outcome: failure ? 'error' : 'success',
      });
    }
    if (failure) alertUser('Не удалось пройти проверку. Попробуйте ещё раз.');
    else if (token) sendCode(token);
  }

  const model: AuthModel = {
    ...validity,
    stage,
    intent,
    phone,
    password,
    repeat,
    channel,
    consent,
    offer,
    captcha,
    error,
    busy: busy || captcha,
    delivery:
      stage === 'code'
        ? {
            channel:
              typeAuth === 'telegram' || typeAuth === 'voice'
                ? typeAuth
                : 'sms',
            notice: notice ?? undefined,
            retryAt: useHeaderStoreNew.getState().authRetryAt,
          }
        : null,
    passwordVisibility: {
      visible,
      onToggle: () => setVisible((value) => !value),
      readOnly: busy,
    },
    setPassword,
    setRepeat,
    setConsent,
    setOffer,
    setChannel,
    changeIntent,
    changePhone(value) {
      if (phone === value) return;
      setChannel(null);
      changeLogin({ target: { value } });
    },
    verify(code) {
      if (code.length === 4 && !error) {
        void request(() =>
          intent === 'loginSMS' ? checkCode(code) : checkRecoveryCode(code)
        );
      }
    },
    submit,
    closeDialog: closeModalAuth,
    backToChannel: () => changeIntent(intent),
  };

  return (
    <AuthView
      model={model}
      showCaptchaNote={Boolean(captchaKey)}
      onError={onError}
      onRetry={onRetry}
      documentLink={(target, label) => (
        <Link href={`/${city}/${target}`} onClick={closeModalAuth}>
          {label}
        </Link>
      )}
    >
      {captcha && (
        <InvisibleSmartCaptcha
          sitekey={captchaKey}
          language="ru"
          hideShield
          visible
          onSuccess={(token) => finishCaptcha(token)}
          onChallengeVisible={() =>
            trackUmami('auth_captcha_challenge', { screen })
          }
          onChallengeHidden={() => finishCaptcha()}
          onNetworkError={() => finishCaptcha(undefined, 'network_error')}
          onJavascriptError={() => finishCaptcha(undefined, 'javascript_error')}
        />
      )}
    </AuthView>
  );
}
