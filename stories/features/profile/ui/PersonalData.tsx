import { useId, useState } from 'react';
import { Grid, ThemeProvider, useTheme } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { MobileDatePicker } from '@mui/x-date-pickers/MobileDatePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { ruRU } from '@mui/x-date-pickers/locales';
import { ru } from 'date-fns/locale';
import { subYears } from 'date-fns';
import MyTextInput from '@stories/shared/ui/text-input/MyTextInput';
import { SwitchIOS, SwitchContactsMobile } from '@/ui/MySwitch';
import AddressSwitch from '@/ui/Switch';
import { EditPencilMobile, LockMobile, ProfileIconNew } from '@/ui/Icons';
import { isValidEmail } from '@/utils/email';
import type { customer } from '@stories/entities/profile/model/demo';
import { BirthdayField } from '@stories/shared/ui/forms/BirthdayField';
import './PersonalData.scss';

type User = typeof customer;
type Props = { user: User; mobile: boolean; onChange: (user: User) => void };
type EditableField = 'name' | 'email';

// Задаём доступное имя вложенному MuiSwitch через тему.
export function ProfileSwitch({ mobile, address, label, checked, onClick }: {
  mobile: boolean; address?: boolean; label: string; checked: boolean; onClick: () => void;
}) {
  const theme = useTheme();
  const Toggle = mobile ? SwitchContactsMobile : address ? AddressSwitch : SwitchIOS;
  return <ThemeProvider theme={{ ...theme, components: { ...theme.components,
    MuiSwitch: { defaultProps: { slotProps: { input: { 'aria-label': label } } } },
  } }}>
    <Toggle checked={checked} onClick={onClick} />
  </ThemeProvider>;
}

function Birthday({ user, mobile, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date | null>(null);
  const today = new Date();
  function close() {
    setOpen(false);
    setDraft(null);
  }

  return <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ru}
    localeText={{
      ...ruRU.components.MuiLocalizationProvider.defaultProps.localeText,
      okButtonLabel: 'Выбрать',
    }}>
    <MobileDatePicker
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
      disabled={!!user.birthday}
      value={user.birthday ?? draft}
      onChange={setDraft}
      onAccept={(birthday, context) => {
        if (birthday && !context.validationError && !user.birthday) onChange({ ...user, birthday });
      }}
      slots={{ field: BirthdayField }}
      slotProps={{
        field: { 'aria-placeholder': mobile ? 'День рождения' : 'Выберите дату' },
        toolbar: { toolbarFormat: 'd MMMM yyyy' },
        actionBar: { actions: ['cancel', 'accept'] },
        mobilePaper: { className: 'profile-birthday-window' },
        // MUI при закрытии по фону или Escape по умолчанию подтверждает выбранную дату.
        dialog: { onClose: close },
      }}
    />
  </LocalizationProvider>;
}

// modules/profile/profile/profilePC.jsx и profileMobile.js
export function PersonalData({ user, mobile, onChange }: Props) {
  const id = useId();
  const [changes, setChanges] = useState<Partial<Pick<User, EditableField>>>({});
  const form = { ...user, ...changes };
  const [errors, setErrors] = useState({ name: '', email: '' });
  function save(key: EditableField) {
    const value = form[key].trim();
    const error = key === 'name' && !value ? 'Введите имя'
      : key === 'email' && value && !isValidEmail(value) ? 'Проверьте электронную почту' : '';
    setErrors(previous => ({ ...previous, [key]: error }));
    if (error) return;
    setChanges(previous => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (user[key] !== value) onChange({ ...user, [key]: value });
  }
  function input(key: 'name' | 'phone' | 'email', label: string, placeholder: string) {
    return <>
      <label style={visuallyHidden} htmlFor={id + key}>{label}</label>
      <MyTextInput id={id + key} value={form[key]} autoComplete="off" type={key === 'email' ? 'email' : 'text'}
        placeholder={placeholder} readOnly={key === 'phone'}
        func={(event: React.ChangeEvent<HTMLInputElement>) => {
          if (key === 'phone') return;
          setChanges({ ...changes, [key]: event.target.value });
          if (errors[key]) setErrors(previous => ({ ...previous, [key]: '' }));
        }}
        onBlur={() => key !== 'phone' && save(key)}
        onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
          if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
        }} />
    </>;
  }
  const name = input('name', 'Имя', 'Имя');
  const email = input('email', 'Электронная почта', mobile ? 'Электронная @ почта' : 'name@mail.ru');
  const toggle = <ProfileSwitch label="Получать рассылки" mobile={mobile} checked={user.subscribed}
    onClick={() => onChange({ ...user, subscribed: !user.subscribed })} />;
  const date = <Birthday mobile={mobile} user={user} onChange={onChange} />;
  const warning = (error: string) => error && <span className="profile-field-error" role="alert">{error}</span>;
  if (mobile) return <div className="profileData profileMain">
    <div className="dataItem profileMain">{name}<EditPencilMobile />{warning(errors.name)}</div>
    <div className="dataItem profileMain"><span className="itemSpan">{user.phone}</span><LockMobile /></div>
    <div className="dataItem_ profileMain_">{date}
      {user.birthday ? <LockMobile /> : <div className="dateText">Подарим промокод ко дню рождения</div>}
    </div>
    <div className="dataItem profileMain">{email}<EditPencilMobile />{warning(errors.email)}</div>
    <div className="dataItem profileMain">
      <span className="itemSwitch" style={{ color: user.subscribed ? 'rgba(0,0,0,.8)' : 'rgba(0,0,0,.4)' }}>Хочу получать рассылки с акциями, скидками и подарками</span>
      {toggle}
    </div>
  </div>;
  return <>
    <Grid size={12} className="main_data">
      <div><span>{user.name.charAt(0).toUpperCase() || <ProfileIconNew />}</span></div>
      <div>
        <div style={{ marginTop: '.1vw' }}>{name}</div>
        <div style={{ marginTop: '-1.2vw' }}>{input('phone', 'Телефон', '')}</div>
        <div style={{ marginTop: '-1.2vw' }}>{email}</div>
        {warning([errors.name, errors.email].filter(Boolean).join('. '))}
      </div>
    </Grid>
    <Grid size={12} className="check_data"><div><div>
      <span>Хочу получать рассылки с акциями и скидками</span>{toggle}
    </div></div></Grid>
    <Grid size={12} className="date_data">
      <div><div><span>Подарим промокод на бесплатный ролл ко дню рождения.</span></div></div>
      <div>
        <div><span>Дата вашего рождения</span></div>
        <div>{date}</div>
        <div>Дату рождения можно выбрать только один раз. Будьте внимательны, так как изменить её позже не получится.</div>
      </div>
    </Grid>
  </>;
}
