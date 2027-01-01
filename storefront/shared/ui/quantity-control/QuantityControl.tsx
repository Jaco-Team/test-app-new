import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { QuantitySign } from './QuantitySign';

interface QuantityControlProps {
  name: string;
  value: number;
  onChange: (value: number) => void;
  limit?: number;
  disabled?: boolean;
  holdToClear?: boolean;
  plusRef?: Ref<HTMLButtonElement>;
  children?: ReactNode;
}

// Контейнером служит строка корзины или блок цены в карточке.
export function QuantityControl({
  name,
  value,
  onChange,
  limit = 99,
  disabled,
  holdToClear,
  plusRef,
  children,
}: QuantityControlProps) {
  const timer = useRef<number | undefined>(undefined);
  const cleared = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(
    () => () => window.clearTimeout(timer.current),
    [disabled, value, holdToClear]
  );

  return (
    <>
      <button
        type="button"
        className="minus"
        disabled={disabled || value === 0}
        aria-label={`Уменьшить количество ${name}`}
        onPointerDown={(event) => {
          if (!holdToClear || event.button !== 0 || !event.isPrimary) return;
          stop();
          cleared.current = false;
          timer.current = window.setTimeout(() => {
            cleared.current = true;
            onChange(0);
          }, 600);
        }}
        onPointerCancel={stop}
        onPointerUp={stop}
        onPointerLeave={stop}
        onBlur={stop}
        onClick={(event) => {
          if (!cleared.current || event.detail === 0) onChange(value - 1);
          cleared.current = false;
        }}
      >
        <QuantitySign sign="minus" />
      </button>
      <span role="status" aria-label={`В корзине ${name}`}>
        {children ?? value}
      </span>
      <button
        type="button"
        ref={plusRef}
        className="plus"
        disabled={disabled || value >= limit}
        aria-label={`Увеличить количество ${name}`}
        onClick={() => onChange(value + 1)}
      >
        <QuantitySign sign="plus" />
      </button>
    </>
  );
}
