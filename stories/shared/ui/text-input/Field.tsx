import { useState } from 'react';
import { CommentField } from '@/storefront/shared/ui/text-input/CommentField';
import MyTextInput, {
  FormattedInputs,
} from '@/storefront/shared/ui/text-input/MyTextInput';

type FieldProps = {
  field: 'name' | 'phone' | 'comment';
  initialValue: string;
  readOnly?: boolean;
  disabled?: boolean;
};

export function Field({ field, initialValue, readOnly, disabled }: FieldProps) {
  const [value, setValue] = useState(initialValue);
  const props = {
    value,
    readOnly,
    disabled,
    autoComplete: 'off',
    func: (event: { target: { value: string } }) =>
      setValue(event.target.value),
  };
  return (
    <div style={{ width: 'min(86vw, 360px)', maxWidth: '100%' }}>
      {field === 'phone' ? (
        <FormattedInputs
          {...props}
          type="tel"
          label="Телефон"
          placeholder="8 (000) 000-00-00"
          mask
        />
      ) : field === 'comment' ? (
        <CommentField
          value={value}
          onChange={setValue}
          readOnly={readOnly}
          disabled={disabled}
          label="Сообщение курьеру"
        />
      ) : (
        <MyTextInput {...props} label="Имя" />
      )}
    </div>
  );
}
