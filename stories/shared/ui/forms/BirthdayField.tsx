import { TextField } from '@mui/material';
import { usePickerAdapter, usePickerContext } from '@mui/x-date-pickers/hooks';

// На сайте всё поле открывает календарь. Стандартное поле MUI X 9 редактирует дату по частям.
export function BirthdayField({
  'aria-placeholder': placeholder,
}: {
  'aria-placeholder'?: string;
}) {
  const {
    triggerStatus,
    setOpen,
    rootRef,
    triggerRef,
    rootClassName,
    label,
    value,
    fieldFormat,
    open: expanded,
  } = usePickerContext();
  const adapter = usePickerAdapter();
  const disabled = triggerStatus !== 'enabled';
  const open = () => {
    if (!disabled) setOpen(true);
  };
  return (
    <TextField
      ref={rootRef}
      inputRef={triggerRef}
      className={rootClassName}
      label={label}
      fullWidth={!!label}
      size={label ? 'small' : 'medium'}
      value={value ? adapter.formatByString(value, fieldFormat) : ''}
      placeholder={placeholder}
      disabled={disabled}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      }}
      slotProps={{
        input: { readOnly: true },
        htmlInput: {
          'aria-label': 'Дата рождения',
          'aria-haspopup': 'dialog',
          'aria-expanded': expanded,
        },
      }}
    />
  );
}
