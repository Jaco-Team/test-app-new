import { useState, type ElementType } from 'react';
import { subYears } from 'date-fns';

// В MUI X 7 поле открывает календарь целиком, в MUI X 9 подключаем слот с тем же поведением.
export function BirthdayPicker({
  Picker,
  Field,
  mobile,
  birthday,
  onAccept,
}: {
  Picker: ElementType;
  Field?: ElementType;
  mobile: boolean;
  birthday: Date | null;
  onAccept: (date: Date) => void;
}) {
  const placeholder = mobile ? 'День рождения' : 'Выберите дату';
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date | null>(null);
  const today = new Date();
  function close() {
    setOpen(false);
    setDraft(null);
  }

  return (
    <Picker
      className="profile-birthday-input"
      format="d MMMM yyyy"
      minDate={subYears(today, 100)}
      maxDate={subYears(today, 10)}
      views={['year', 'month', 'day']}
      fixedWeekNumber={6}
      orientation="portrait"
      open={open}
      onOpen={() => setOpen(true)}
      onClose={close}
      closeOnSelect={false}
      disabled={!!birthday}
      value={birthday ?? draft}
      onChange={setDraft}
      onAccept={(date: Date | null, context: { validationError?: unknown }) => {
        if (date && !context.validationError && !birthday) onAccept(date);
      }}
      slots={Field ? { field: Field } : undefined}
      slotProps={{
        ...(Field
          ? { field: { 'aria-placeholder': placeholder } }
          : {
              textField: {
                placeholder,
                inputProps: { 'aria-label': 'Дата рождения' },
              },
            }),
        toolbar: { toolbarFormat: 'd MMMM yyyy' },
        actionBar: { actions: ['cancel', 'accept'] },
        mobilePaper: { className: 'profile-birthday-window' },
        // MUI при закрытии по фону или Escape по умолчанию подтверждает выбранную дату.
        dialog: { onClose: close },
      }}
    />
  );
}
