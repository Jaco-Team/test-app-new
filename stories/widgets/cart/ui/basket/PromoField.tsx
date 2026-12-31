import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { InputAdornment } from '@/site/shared/ui/PageMaterial';
import MyTextInput from '@stories/shared/ui/text-input/MyTextInput';
import { productPrice } from '@stories/entities/product/model/productInfo';

interface PromoFieldProps {
  mobile?: boolean;
  code: string;
  amount?: number;
  message?: ReactNode;
  invalid?: boolean;
  applied?: boolean;
  offline?: boolean;
  onChange: (code: string) => void;
  onApply: () => void;
  onRemove?: () => void;
}

export function PromoField({
  mobile,
  code,
  amount,
  message,
  invalid,
  applied,
  offline,
  onChange,
  onApply: apply,
  onRemove,
}: PromoFieldProps) {
  const edited = useRef(false);

  function submit() {
    edited.current = false;
    apply();
  }

  return (
    <>
      <div className={mobile ? 'CartPromo' : 'SpacePromoRoot'}>
        <MyTextInput
          placeholder="Есть промокод"
          value={code}
          label=""
          name="coupon_token"
          id="coupon-token"
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (!event.repeat) submit();
          }}
          onBlur={() => {
            if (edited.current) submit();
          }}
          func={(event: { target: { value: string } }) => {
            edited.current = true;
            onChange(event.target.value);
          }}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="done"
          disableAutofill
          suppressAutofill
          inputAdornment={
            <InputAdornment position="end">
              {(invalid || applied) && (
                <div
                  className="circleInput"
                  style={invalid ? { background: '#DD1A32' } : undefined}
                />
              )}
            </InputAdornment>
          }
        />
        {amount !== undefined && (
          <div aria-label="Сумма заказа">{productPrice(String(amount))}</div>
        )}
      </div>
      <div
        className={mobile ? 'CartItemDescPromo' : 'DescPromo'}
        aria-live="polite"
      >
        <span style={{ color: invalid ? '#DD1A32' : 'rgba(0,0,0,0.8)' }}>
          {message}
        </span>
        {offline && (
          <button type="button" onClick={apply}>
            Повторить
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onRemove}
          >
            Убрать промокод
          </button>
        )}
      </div>
    </>
  );
}
