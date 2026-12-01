import { useEffect, useState } from 'react';
import { useHeaderStoreNew } from '@/components/store';

const CHANNELS = [
  { value: 'sms', label: 'СМС' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'voice', label: 'Звонок' },
];

export function useDeliveryChannel() {
  const canChoose = useHeaderStoreNew((state) => state.canChooseAuthChannel);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!canChoose) setSelected(null);
  }, [canChoose]);

  const retryAt = useHeaderStoreNew(state => state.authRetryAt);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!retryAt) return;
    setNow(Date.now());
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [retryAt]);

  return [canChoose ? selected : 'auto', setSelected, Math.max(0, Math.ceil((retryAt - now) / 1000))];
}

export default function DeliveryChannel({ channel, onChange, disabled, labelId }) {
  const moveSelection = (event) => {
    const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
    const next = buttons[(buttons.indexOf(event.target) + direction + buttons.length) % buttons.length];
    next.focus();
    next.click();
  };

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
            {CHANNELS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={channel === value}
                tabIndex={value === (channel || CHANNELS[0].value) ? 0 : -1}
                className={channel === value ? 'active' : ''}
                disabled={disabled}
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
