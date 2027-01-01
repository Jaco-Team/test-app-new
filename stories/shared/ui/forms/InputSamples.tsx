import { useState, type ChangeEvent } from 'react';
import { IconButton, InputAdornment, TextField } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { MobileDatePicker } from '@mui/x-date-pickers/MobileDatePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { ruRU } from '@mui/x-date-pickers/locales';
import { ru } from 'date-fns/locale';
import { subYears } from 'date-fns';
import AuthCode from 'react-auth-code-input';
import {
  EyeHide_modalOrder,
  EyeShow_modalOrder,
} from '@/storefront/shared/ui/Icons';
import MyTextInput from '@/storefront/shared/ui/text-input/MyTextInput';
import MyAutocomplete from '@/storefront/shared/ui/text-input/MyAutocomplete';
import { isValidEmail } from '@/storefront/shared/lib/email';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { BirthdayField } from './BirthdayField';

// Управление видимостью из AuthView.
export function PasswordSample({ revealed = false }: { revealed?: boolean }) {
  const [visible, setVisible] = useState(revealed);
  const [value, setValue] = useState('demo123');
  const Eye = visible ? EyeShow_modalOrder : EyeHide_modalOrder;
  return (
    <MyTextInput
      label="Пароль"
      type={visible ? 'text' : 'password'}
      value={value}
      autoComplete="new-password"
      disableAutofill
      spellCheck={false}
      func={(event: ChangeEvent<HTMLInputElement>) =>
        setValue(event.target.value.replaceAll(' ', ''))
      }
      inputAdornment={
        <InputAdornment position="end">
          <IconButton
            aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            edge="end"
            onClick={() => setVisible(!visible)}
            size="small"
          >
            <Eye width={28} height={28} aria-hidden="true" />
          </IconButton>
        </InputAdornment>
      }
    />
  );
}

export function EmailSample() {
  const [value, setValue] = useState('anna@');
  const valid = isValidEmail(value);
  return (
    <TextField
      fullWidth
      size="small"
      type="email"
      label="Электронная почта"
      autoComplete="off"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      error={!valid}
      helperText={
        valid ? 'Адрес указан верно' : 'Введите адрес в формате name@example.ru'
      }
      slotProps={{ formHelperText: { 'aria-live': 'polite' } }}
    />
  );
}

export function CodeSample() {
  const [complete, setComplete] = useState(false);
  return (
    <div
      role="group"
      aria-label="Проверочный код"
      className="forms-example__confirmation"
    >
      <AuthCode
        allowedCharacters="numeric"
        length={4}
        autoFocus={false}
        ariaLabel="Цифра кода"
        containerClassName="forms-example__cells"
        inputClassName="forms-example__digit"
        onChange={(value) => setComplete(value.length === 4)}
      />
      <span role="status">
        {complete ? 'Код введён' : 'Введите четыре цифры'}
      </span>
    </div>
  );
}

const streets = [
  'ул. Юбилейная, 40',
  'ул. Революционная, 52',
  'ул. Мира, 61',
  'ул. Ленина, 90',
];

// Контролируемый режим MyAutocomplete из site/features/address/ui/AddressForm.tsx.
export function StreetSample() {
  const [value, setValue] = useState('');
  const mobile = useHomeMobileLayout();
  const data = streets
    .filter((street) =>
      street.toLowerCase().includes(value.trim().toLowerCase())
    )
    .map((name) => ({ name }));
  return (
    <MyAutocomplete
      data={data}
      inputValue={value}
      onInputValueChange={setValue}
      onChange={(selected) => setValue(selected.name)}
      onCommit={() => setValue((current) => current.trim())}
      label="Улица и номер дома"
      placeholder="Начните вводить улицу"
      variant={mobile ? 'outlined' : 'standard'}
      matches={mobile}
      name="street"
    />
  );
}

// Календарь профиля с ограничениями возраста из site/pages/profile/ui/ProfilePage.tsx.
export function BirthdaySample() {
  const [value, setValue] = useState<Date | null>(new Date(1994, 3, 15));
  const today = new Date();
  return (
    <LocalizationProvider
      dateAdapter={AdapterDateFns}
      adapterLocale={ru}
      localeText={{
        ...ruRU.components.MuiLocalizationProvider.defaultProps.localeText,
        okButtonLabel: 'Выбрать',
      }}
    >
      <MobileDatePicker
        label="Дата рождения"
        format="d MMMM yyyy"
        value={value}
        onChange={setValue}
        minDate={subYears(today, 100)}
        maxDate={subYears(today, 10)}
        views={['year', 'month', 'day']}
        orientation="portrait"
        fixedWeekNumber={6}
        closeOnSelect={false}
        slots={{ field: BirthdayField }}
        slotProps={{ actionBar: { actions: ['cancel', 'accept'] } }}
      />
    </LocalizationProvider>
  );
}
