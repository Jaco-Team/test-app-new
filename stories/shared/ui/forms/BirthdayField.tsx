import { TextField } from '@mui/material';
import { usePickerAdapter, usePickerContext } from '@mui/x-date-pickers/hooks';

// На сайте всё поле открывает календарь. Стандартное поле MUI X 9 редактирует дату по частям.
export function BirthdayField({ 'aria-placeholder': placeholder }: { 'aria-placeholder'?: string }) {
  const picker = usePickerContext();
  const adapter = usePickerAdapter();
  const disabled = picker.triggerStatus !== 'enabled';
  const open = () => {
    if (!disabled) picker.setOpen(true);
  };
  return <TextField ref={picker.rootRef} inputRef={picker.triggerRef} className={picker.rootClassName}
    label={picker.label} fullWidth={!!picker.label} size={picker.label ? 'small' : 'medium'}
    value={picker.value ? adapter.formatByString(picker.value, picker.fieldFormat) : ''}
    placeholder={placeholder} disabled={disabled} onClick={open}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    }}
    slotProps={{
      input: { readOnly: true },
      htmlInput: { 'aria-label': 'Дата рождения', 'aria-haspopup': 'dialog', 'aria-expanded': picker.open },
    }} />;
}
