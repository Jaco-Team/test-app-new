import type {
  AuthIntent,
  DeliveryChannel,
  AuthDeliveryResult,
} from '@/storefront/features/auth/model/authForm';
export type {
  AuthIntent,
  DeliveryChannel,
  AuthDeliveryResult,
} from '@/storefront/features/auth/model/authForm';
import { smsResendSeconds } from '@/storefront/shared/lib/authRetryAfter';

export const authScenarios = [
  'standard',
  'slow-response',
  'form-error',
  'login-error',
  'password-expired',
  'captcha-off',
  'captcha-challenge',
  'captcha-error',
  'connection-error',
  'delivery-error',
  'channel-required',
  'delivery-uncertain',
  'sms',
  'telegram',
  'flashcall',
  'short-timer',
  'verification-error',
  'code-expired',
  'confirmation-expired',
  'save-error',
] as const;

export type AuthScenario = (typeof authScenarios)[number];

interface DeliveryResponse {
  st?: boolean;
  type?: DeliveryChannel | 'flashcall';
  sms_fallback?: boolean;
  code_sent?: boolean;
  error_code?: 'delivery_uncertain' | 'delivery_channel_required';
  channel_selection_required?: boolean;
  retry_after?: number;
  text?: string;
}

// Локальные варианты ответа requestAuthCode из site/entities/session/model/header.ts.
function deliveryResponse(
  scenario: AuthScenario,
  selected: DeliveryChannel
): DeliveryResponse {
  switch (scenario) {
    case 'connection-error':
      return { text: 'Проверьте соединение и попробуйте ещё раз.' };
    case 'delivery-error':
      return {
        channel_selection_required: true,
        text: 'Не удалось получить код. Попробуйте позже.',
      };
    case 'channel-required':
      return {
        channel_selection_required: true,
        error_code: 'delivery_channel_required',
      };
    case 'delivery-uncertain':
      return { type: 'sms', error_code: 'delivery_uncertain' };
    case 'sms':
      return { type: 'sms', code_sent: true };
    case 'telegram':
      return { type: 'telegram', st: true };
    case 'flashcall':
      return { type: 'flashcall', st: true };
    case 'short-timer':
      return { type: 'sms', st: true, retry_after: 1 };
    default:
      return selected === 'auto'
        ? { st: true, type: 'voice', sms_fallback: true }
        : { st: true, type: selected };
  }
}

type RequestResult =
  { delivery: AuthDeliveryResult } | { choose: boolean; message: string };
type CheckResult =
  { ok: true } | { ok: false; message: string; expired?: boolean };
type Challenge = { phone: string; intent: AuthIntent; expiresAt: number };

const expiredCode = {
  ok: false,
  expired: true,
  message: 'Срок действия кода истёк. Запросите код ещё раз.',
} as const;
const expiredConfirmation = {
  ok: false,
  expired: true,
  message: 'Подтверждение номера истекло. Запросите код ещё раз.',
} as const;

// Один экземпляр на витрину. При размонтировании не остаётся данных в браузерных хранилищах.
// Проверки и лимиты времени нужны только для демонстрации интерфейса.
export function createAuthDemo() {
  const passwords = new Map<string, string>();
  const registered = new Set<string>();
  const requested = new Map<string, string>();

  function open(scenario: AuthScenario = 'standard') {
    // Ошибки одноразовые, поэтому повторная попытка в том же окне может завершиться успешно.
    let pending = scenario;
    let code: Challenge | undefined;
    let confirmation: Challenge | undefined;

    function take(...cases: AuthScenario[]) {
      if (!cases.includes(pending)) return false;
      pending = 'standard';
      return true;
    }

    function login(phone: string, password: string): CheckResult {
      if (take('login-error'))
        return {
          ok: false,
          message: 'Проверьте соединение и попробуйте ещё раз.',
        };
      if (password !== (passwords.get(phone) ?? 'demo123')) {
        return { ok: false, message: 'Неверный телефон или пароль' };
      }
      if (take('password-expired')) {
        return {
          ok: false,
          expired: true,
          message:
            'Срок действия пароля истёк. Подтвердите номер и задайте новый пароль.',
        };
      }
      return { ok: true };
    }

    function requestCode(
      phone: string,
      intent: AuthIntent,
      channel: DeliveryChannel
    ): RequestResult {
      const today = new Date().toDateString();
      const firstRequest = channel === 'auto' && requested.get(phone) !== today;
      const response = deliveryResponse(
        channel === 'auto' && !firstRequest ? 'channel-required' : pending,
        channel
      );
      take(
        'connection-error',
        'delivery-error',
        'channel-required',
        'delivery-uncertain',
        'sms',
        'telegram',
        'flashcall',
        'short-timer'
      );
      const uncertain =
        response.error_code === 'delivery_uncertain' && response.type === 'sms';
      if (!(response.st || response.code_sent || uncertain)) {
        return {
          choose: Boolean(response.channel_selection_required),
          message:
            response.error_code === 'delivery_channel_required'
              ? ''
              : response.text || 'Не удалось получить код. Попробуйте позже.',
        };
      }
      const type = response.type || channel;
      const now = Date.now();
      requested.set(phone, today);
      confirmation = undefined;
      code = { phone, intent, expiresAt: now + 5 * 60_000 };
      return {
        delivery: {
          channel: type === 'flashcall' || type === 'auto' ? 'voice' : type,
          notice: uncertain
            ? 'delivery_uncertain'
            : type === 'voice' && response.sms_fallback
              ? 'sms_fallback'
              : undefined,
          retryAt: now + smsResendSeconds(response) * 1000,
        },
      };
    }

    function verify(
      phone: string,
      intent: AuthIntent,
      value: string
    ): CheckResult {
      if (
        !code ||
        code.phone !== phone ||
        code.intent !== intent ||
        code.expiresAt <= Date.now() ||
        take('code-expired')
      ) {
        code = undefined;
        return expiredCode;
      }
      if (take('verification-error'))
        return {
          ok: false,
          message: 'Проверьте соединение и попробуйте ещё раз.',
        };
      if (value !== '1234')
        return { ok: false, message: 'Код неверный. Попробуйте ещё раз' };
      code = undefined;
      if (intent === 'recovery' || intent === 'register') {
        confirmation = { phone, intent, expiresAt: Date.now() + 10 * 60_000 };
      }
      return { ok: true };
    }

    function save(
      phone: string,
      intent: AuthIntent,
      password: string
    ): CheckResult {
      if (
        !confirmation ||
        confirmation.phone !== phone ||
        confirmation.intent !== intent ||
        confirmation.expiresAt <= Date.now() ||
        take('confirmation-expired')
      ) {
        confirmation = undefined;
        return expiredConfirmation;
      }
      if (take('save-error'))
        return { ok: false, message: 'Не удалось сохранить пароль.' };
      passwords.set(phone, password);
      if (intent === 'register') registered.add(phone);
      confirmation = undefined;
      return { ok: true };
    }

    return {
      login,
      requestCode,
      verify,
      save,
      captcha: () =>
        take('captcha-challenge')
          ? 'challenge'
          : take('captcha-error')
            ? 'error'
            : 'success',
    };
  }

  return {
    open,
    isRegistered(phone: string) {
      return registered.has(phone);
    },
    forget(phone: string) {
      passwords.delete(phone);
      registered.delete(phone);
      requested.delete(phone);
    },
  };
}

export type AuthDemo = ReturnType<typeof createAuthDemo>;
