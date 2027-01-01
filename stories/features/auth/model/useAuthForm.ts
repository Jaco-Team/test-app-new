import {
  authValidity,
  type AuthStage as Stage,
} from '@/storefront/features/auth/model/authForm';
import { useEffect, useRef, useState } from 'react';
import {
  createAuthDemo,
  type AuthDemo,
  type AuthDeliveryResult,
  type AuthIntent,
  type AuthScenario,
  type DeliveryChannel,
} from './authDemo';

export type AuthPreview =
  AuthIntent | 'filled' | 'channel' | 'code' | 'password' | 'mismatch';
export interface AuthFormProps {
  preview?: AuthPreview;
  auth?: AuthDemo;
  scenario?: AuthScenario;
  onClose: () => void;
  onAuthenticated?: (phone: string, intent: AuthIntent) => void;
  onComplete: (phone: string) => void;
}

// Для отдельных примеров начинаем с нужного шага той же локальной сессии.
// После подтверждения сохраняется обычный срок действия кода или номера.
function initialForm(
  auth: AuthDemo | undefined,
  scenario: AuthScenario,
  preview: AuthPreview
) {
  const flow = (auth ?? createAuthDemo()).open(scenario);
  const phone = preview === 'start' ? '' : '8 (000) 000-00-00';
  const passwordStep = preview === 'password' || preview === 'mismatch';
  const intent: AuthIntent =
    passwordStep || preview === 'recovery'
      ? 'recovery'
      : preview === 'register'
        ? 'register'
        : preview === 'filled' || preview === 'start'
          ? 'start'
          : 'loginSMS';
  let stage: Stage = 'phone';
  let delivery: AuthDeliveryResult | null = null;
  if (preview === 'code' || passwordStep) {
    const response = flow.requestCode(phone, intent, 'auto');
    if ('delivery' in response) {
      stage =
        passwordStep && flow.verify(phone, intent, '1234').ok
          ? 'password'
          : 'code';
      delivery = response.delivery;
    }
  }
  return { flow, stage, phone, intent, delivery };
}

// Аналог навигации и блокировок site/features/auth/ui/AuthDialog.tsx. У каждого открытия свои код и подтверждение.
export function useAuthForm({
  auth,
  scenario = 'standard',
  preview = 'start',
  onClose,
  onAuthenticated,
  onComplete,
}: AuthFormProps) {
  const [initial] = useState(() => initialForm(auth, scenario, preview));
  const { flow } = initial;
  const [stage, setStage] = useState<Stage>(initial.stage);
  const [intent, setIntent] = useState<AuthIntent>(initial.intent);
  const [phone, setPhone] = useState(initial.phone);
  const [password, setPassword] = useState(
    preview === 'filled' || preview === 'mismatch' ? 'demo123' : ''
  );
  const [repeat, setRepeat] = useState(preview === 'mismatch' ? 'demo456' : '');
  const [visible, setVisible] = useState(false);
  const [channel, setChannel] = useState<DeliveryChannel | null>(
    preview === 'channel' ? null : 'auto'
  );
  const [delivery, setDelivery] = useState<AuthDeliveryResult | null>(
    initial.delivery
  );
  const [consent, setConsent] = useState(false);
  const [offer, setOffer] = useState(false);
  const [error, setError] = useState('');
  const [captcha, setCaptcha] = useState(false);
  const [loading, setLoading] = useState(false);
  const pending = useRef<number | null>(null);
  const authenticated = useRef(false);
  const busy = loading || captcha;
  const { start, register, ready, validCredentials, canSend, canSave } =
    authValidity(intent, phone, password, repeat, channel, consent, offer);

  function cancel() {
    if (pending.current !== null) window.clearTimeout(pending.current);
    pending.current = null;
  }

  useEffect(() => cancel, []);

  // Флаг в ref закрывает и повторный Enter до ререндера, и двойной onChange последней цифры.
  function request(apply: () => void) {
    if (pending.current !== null) return;
    setLoading(true);
    pending.current = window.setTimeout(
      () => {
        pending.current = null;
        setLoading(false);
        apply();
      },
      scenario === 'slow-response' ? 900 : 240
    );
  }

  function closeDialog() {
    cancel();
    if (stage === 'done') onComplete(phone);
    else onClose();
  }

  function resetPassword() {
    setPassword('');
    setRepeat('');
    setVisible(false);
  }

  // После сохранения пароля сессия уже активна, но окно остаётся на шаге «Готово».
  function authenticate() {
    if (authenticated.current) return;
    authenticated.current = true;
    resetPassword();
    onAuthenticated?.(phone, intent);
    if (register || intent === 'recovery') setStage('done');
    else onComplete(phone);
  }

  function changePhone(value: string) {
    if (value === phone) return;
    cancel();
    setLoading(false);
    setCaptcha(false);
    setPhone(value);
    setChannel('auto');
    setDelivery(null);
    if (!start) resetPassword();
  }

  function changeIntent(next: AuthIntent) {
    cancel();
    setLoading(false);
    setCaptcha(false);
    setIntent(next);
    setStage('phone');
    setError('');
    resetPassword();
    setConsent(false);
    setOffer(false);
    setChannel(channel === 'auto' ? 'auto' : null);
    setDelivery(null);
  }

  function backToChannel() {
    setStage('phone');
    setDelivery(null);
    setChannel(null);
    resetPassword();
  }

  function send() {
    if (!channel) return;
    const result = flow.requestCode(phone, intent, channel);
    if ('delivery' in result) {
      setDelivery(result.delivery);
      setStage('code');
    } else {
      if (result.choose) setChannel(null);
      setError(result.message);
    }
  }

  function verify(value: string) {
    request(() => {
      const result = flow.verify(phone, intent, value);
      if (result.ok === false) {
        if (result.expired) backToChannel();
        setError(result.message);
      } else if (intent === 'loginSMS') {
        authenticate();
      } else {
        setStage('password');
      }
    });
  }

  function submit() {
    if (busy || error) return;
    if (stage === 'password') {
      if (password.length < 6)
        return setError('Пароль должен содержать минимум 6 символов');
      if (password !== repeat) return setError('Пароли не совпадают');
      request(() => {
        const result = flow.save(phone, intent, password);
        if (result.ok === false) {
          if (result.expired) backToChannel();
          setError(result.message);
        } else {
          authenticate();
        }
      });
    } else if (start) {
      if (!validCredentials)
        return setError(
          'Укажите телефон и пароль (минимум 5 символов, без пробелов)'
        );
      request(() => {
        const result = flow.login(phone, password);
        if (result.ok === false) {
          if (result.expired) changeIntent('recovery');
          setError(result.message);
        } else {
          authenticate();
        }
      });
    } else if (channel !== null) {
      if (!canSend) {
        setError(
          register
            ? 'Укажите номер телефона и подтвердите согласия'
            : 'Укажите номер телефона'
        );
        return;
      }
      request(() => {
        const outcome = scenario === 'captcha-off' ? 'success' : flow.captcha();
        if (outcome === 'challenge') setCaptcha(true);
        else if (outcome === 'error')
          setError('Не удалось пройти проверку. Попробуйте ещё раз.');
        else send();
      });
    }
  }

  return {
    stage,
    intent,
    phone,
    password,
    repeat,
    channel,
    delivery,
    consent,
    offer,
    error,
    captcha,
    busy,
    start,
    register,
    ready,
    validCredentials,
    canSend,
    canSave,
    passwordVisibility: {
      visible,
      onToggle: () => setVisible((value) => !value),
      readOnly: busy,
    },
    setPassword,
    setRepeat,
    changePhone,
    setConsent,
    setOffer,
    setChannel,
    changeIntent,
    verify,
    submit,
    closeDialog,
    backToChannel,
    clearError: () => setError(''),
    cancelCaptcha: () => setCaptcha(false),
    confirmCaptcha: () => {
      setCaptcha(false);
      request(send);
    },
  };
}
