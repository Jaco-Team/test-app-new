import {
  forwardRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { TextField } from '@/storefront/shared/ui/PageMaterial';
import { IMaskInput } from 'react-imask';
import { prepareRussianPhoneInput } from '@/storefront/shared/lib/phoneMask';

type NativeInput = InputHTMLAttributes<HTMLInputElement>;
type FieldProps = Pick<
  NativeInput,
  | 'defaultValue'
  | 'id'
  | 'name'
  | 'type'
  | 'placeholder'
  | 'className'
  | 'disabled'
  | 'readOnly'
  | 'autoComplete'
  | 'autoCorrect'
  | 'autoCapitalize'
  | 'spellCheck'
  | 'inputMode'
  | 'enterKeyHint'
  | 'onBlur'
  | 'onKeyDown'
> & {
  label?: string;
  value: string;
  func: NativeInput['onChange'];
  variant?: 'outlined' | 'standard';
  inputAdornment?: ReactNode;
  startAdornment?: ReactNode;
  multiline?: boolean;
  maxRows?: number;
  onFocus?: InputHTMLAttributes<
    HTMLInputElement | HTMLTextAreaElement
  >['onFocus'];
  onMouseDown?: NativeInput['onMouseDown'];
  onTouchStart?: NativeInput['onTouchStart'];
  mask?: boolean;
  disableAutofill?: boolean;
  suppressAutofill?: boolean;
};

interface MaskProps {
  onChange?(event: { target: { value: string } }): void;
}

const PhoneMask = forwardRef<HTMLInputElement, MaskProps>(function PhoneMask(
  { onChange, ...props },
  ref
) {
  return (
    <IMaskInput
      {...props}
      inputRef={ref}
      mask="8 (000) 000-00-00"
      overwrite
      prepare={prepareRussianPhoneInput}
      onAccept={(value) => onChange?.({ target: { value } })}
    />
  );
});

// Варианты MyTextInput и FormattedInputs с сайта используют одно и то же поле MUI.
export default function MyTextInput({
  func,
  mask,
  inputAdornment,
  startAdornment,
  onFocus,
  onMouseDown,
  onTouchStart,
  readOnly,
  disableAutofill,
  suppressAutofill,
  onKeyDown,
  autoComplete,
  autoCorrect,
  autoCapitalize,
  spellCheck,
  inputMode,
  enterKeyHint,
  ...props
}: FieldProps) {
  const [unlocked, setUnlocked] = useState(false);
  const locked = suppressAutofill && !unlocked;
  const unlock = locked ? () => setUnlocked(true) : undefined;

  return (
    <TextField
      {...props}
      size="small"
      style={{ width: '100%', zIndex: 3 }}
      autoComplete={autoComplete ?? (mask ? undefined : 'on')}
      onChange={func}
      onFocus={(event) => {
        unlock?.();
        onFocus?.(event);
      }}
      onMouseDown={unlock}
      onTouchStart={unlock}
      slotProps={{
        input: {
          readOnly: Boolean(readOnly || locked),
          startAdornment,
          endAdornment: inputAdornment,
          inputComponent: mask ? PhoneMask : undefined,
        },
        htmlInput: {
          onKeyDown,
          onMouseDown,
          onTouchStart,
          inputMode,
          enterKeyHint,
          autoCorrect: autoCorrect ?? (mask ? undefined : 'on'),
          autoCapitalize: autoCapitalize ?? (mask ? undefined : 'on'),
          spellCheck: spellCheck ?? (mask ? undefined : true),
          ...(disableAutofill && {
            'data-lpignore': 'true',
            'data-form-type': 'other',
          }),
        },
      }}
    />
  );
}

export { MyTextInput as FormattedInputs };
