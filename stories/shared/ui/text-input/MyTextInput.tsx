import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import TextField from '@mui/material/TextField';
import { IMaskInput } from 'react-imask';
import { prepareRussianPhoneInput } from '@/utils/phoneMask.mjs';

type NativeInput = InputHTMLAttributes<HTMLInputElement>;
type FieldProps = Pick<NativeInput,
  'id' | 'name' | 'type' | 'placeholder' | 'className' | 'disabled' | 'readOnly' |
  'autoComplete' | 'autoCorrect' | 'autoCapitalize' | 'spellCheck' | 'inputMode' |
  'enterKeyHint' | 'onBlur' | 'onKeyDown'
> & {
  label?: string;
  value: string;
  func: NativeInput['onChange'];
  variant?: 'outlined' | 'standard';
  inputAdornment?: ReactNode;
  mask?: boolean;
  disableAutofill?: boolean;
  suppressAutofill?: boolean;
};

interface MaskProps {
  onChange?(event: { target: { value: string } }): void;
}

const PhoneMask = forwardRef<HTMLInputElement, MaskProps>(function PhoneMask({ onChange, ...props }, ref) {
  return <IMaskInput {...props} inputRef={ref} mask="8 (000) 000-00-00" overwrite
    prepare={prepareRussianPhoneInput}
    onAccept={value => onChange?.({ target: { value } })} />;
});

// Варианты MyTextInput и FormattedInputs с сайта используют одно и то же поле MUI.
export default function MyTextInput({
  func, mask, inputAdornment, readOnly, disableAutofill, suppressAutofill, onKeyDown,
  autoComplete, autoCorrect, autoCapitalize, spellCheck, inputMode, enterKeyHint, ...props
}: FieldProps) {
  const [unlocked, setUnlocked] = useState(false);
  const locked = suppressAutofill && !unlocked;
  const unlock = locked ? () => setUnlocked(true) : undefined;

  return (
    <TextField {...props} size="small" style={{ width: '100%', zIndex: 3 }}
      autoComplete={autoComplete ?? (mask ? undefined : 'on')}
      onChange={func} onFocus={unlock} onMouseDown={unlock} onTouchStart={unlock}
      slotProps={{
        input: {
          readOnly: Boolean(readOnly || locked),
          endAdornment: inputAdornment,
          inputComponent: mask ? PhoneMask : undefined,
        },
        htmlInput: {
          onKeyDown, inputMode, enterKeyHint,
          autoCorrect: autoCorrect ?? (mask ? undefined : 'on'),
          autoCapitalize: autoCapitalize ?? (mask ? undefined : 'on'),
          spellCheck: spellCheck ?? (mask ? undefined : true),
          ...(disableAutofill && { 'data-lpignore': 'true', 'data-form-type': 'other' }),
        },
      }}
    />
  );
}

export { MyTextInput as FormattedInputs };
