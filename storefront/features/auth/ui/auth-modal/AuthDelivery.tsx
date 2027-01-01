import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Typography } from '@/storefront/shared/ui/PageMaterial';
import AuthCode, { type AuthCodeRef } from 'react-auth-code-input';
import type { AuthDeliveryResult, DeliveryChannel } from '../../model/authForm';

const channels = [
  { value: 'sms', label: 'СМС' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'voice', label: 'Звонок' },
] as const;

export function AuthDelivery({
  channel,
  onChange,
  disabled,
}: {
  channel: DeliveryChannel | null;
  onChange: (value: DeliveryChannel) => void;
  disabled: boolean;
}) {
  const labelId = useId();
  function moveSelection(event: KeyboardEvent<HTMLDivElement>) {
    const direction = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
    const current = buttons.findIndex((button) => button === event.target);
    const next =
      buttons[(current + direction + buttons.length) % buttons.length];
    next.focus();
    next.click();
  }

  return (
    <div className="authDeliveryChannel">
      {channel === 'auto' ? (
        <span className="authDeliveryLabel">
          При первом запросе за день мы позвоним. Если звонок не пройдёт,
          пришлём код в СМС. При повторном запросе вы сможете выбрать способ.
        </span>
      ) : (
        <>
          <span className="authDeliveryLabel" id={labelId}>
            Выберите, как получить код
          </span>
          <div
            className="authDeliverySeg"
            role="radiogroup"
            aria-labelledby={labelId}
            onKeyDown={moveSelection}
          >
            {channels.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                disabled={disabled}
                aria-checked={channel === value}
                tabIndex={value === (channel ?? channels[0].value) ? 0 : -1}
                className={channel === value ? 'active' : ''}
                onClick={() => onChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const hints = {
  sms_fallback:
    'Введите последние 4 цифры номера звонящего. Отвечать не нужно. Если звонок не пройдёт, введите здесь тот же код из СМС.',
  delivery_uncertain:
    'Если СМС пришла, введите четыре цифры из сообщения. Можно выбрать другой способ.',
  voice:
    'Сейчас поступит звонок — введите последние 4 цифры номера. Отвечать не нужно',
  sms: 'Введите 4 цифры из СМС',
  telegram: 'Введите 4 цифры из Telegram',
};

export function AuthCodeStep({
  delivery,
  phone,
  onBack,
  checking,
  error,
  onVerify,
}: {
  delivery: AuthDeliveryResult;
  phone: string;
  onBack: () => void;
  checking: boolean;
  error: boolean;
  onVerify: (value: string) => void;
}) {
  const codeRef = useRef<AuthCodeRef>(null);
  const { channel, notice, retryAt } = delivery;
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((retryAt - Date.now()) / 1000))
  );
  const resendLabel =
    channel === 'voice' ? 'Позвонить ещё раз' : 'Отправить ещё раз';

  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  useEffect(() => {
    if (error) codeRef.current?.clear();
    else if (!checking) codeRef.current?.focus();
  }, [checking, error]);

  return (
    <>
      <div className="resetCodePhone">{phone}</div>
      <div className="resetCodeHint">{hints[notice ?? channel]}</div>
      <AuthCode
        ref={codeRef}
        autoFocus
        disabled={checking || error}
        allowedCharacters="numeric"
        length={4}
        ariaLabel="Цифра кода"
        containerClassName="resetCodeCells"
        inputClassName="resetCodeCell"
        onChange={(value) => {
          if (value.length === 4 && !checking && !error) onVerify(value);
        }}
      />
      <div className="resetCodeTimer">
        {checking ? (
          <Typography component="span" role="status">
            Проверяем…
          </Typography>
        ) : seconds > 0 ? (
          <Typography component="span">
            {resendLabel} через{' '}
            {new Date(seconds * 1000).toISOString().slice(14, 19)}
          </Typography>
        ) : (
          <Typography
            component="button"
            type="button"
            className="resetCodeLink active"
            onClick={onBack}
          >
            {resendLabel}
          </Typography>
        )}
      </div>
      <div className="resetActions">
        <Typography
          component="button"
          type="button"
          disabled={checking}
          className="resetCodeLink"
          onClick={onBack}
        >
          Выбрать другой способ
        </Typography>
      </div>
    </>
  );
}
