export type AuthIntent = 'start' | 'register' | 'recovery' | 'loginSMS';
export type DeliveryChannel = 'auto' | 'sms' | 'telegram' | 'voice';
export type AuthDeliveryResult = {
  channel: Exclude<DeliveryChannel, 'auto'>;
  notice?: 'sms_fallback' | 'delivery_uncertain';
  retryAt: number;
};

export type AuthStage = 'phone' | 'code' | 'password' | 'done';

export function authValidity(
  intent: AuthIntent,
  phone: string,
  password: string,
  repeat: string,
  channel: DeliveryChannel | null,
  consent: boolean,
  offer: boolean
) {
  const start = intent === 'start';
  const register = intent === 'register';
  const ready = phone.length === 17;
  const validCredentials = ready && /^\S{5,}$/.test(password);
  const canSend =
    ready && channel !== null && (!register || (consent && offer));
  const canSave = password.length >= 6 && password === repeat;
  return { start, register, ready, validCredentials, canSend, canSave };
}
