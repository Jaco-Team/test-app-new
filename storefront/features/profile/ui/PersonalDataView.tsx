import { useId, useState, type ReactNode } from 'react';
import { Grid } from '@/storefront/shared/ui/PageMaterial';
import { visuallyHidden } from '@mui/utils';
import MyTextInput from '@/storefront/shared/ui/text-input/MyTextInput';
import { ProfileSwitch } from './ProfileSwitch';
import { ProfileIconNew } from '@/storefront/shared/ui/icons/header';
import {
  EditPencilMobile,
  LockMobile,
} from '@/storefront/shared/ui/icons/profile';
import { isValidEmail } from '@/storefront/shared/lib/email';

export type PersonalDetails = {
  name: string;
  phone: string;
  email: string;
  subscribed: boolean;
  birthday: Date | null;
};

type EditableField = 'name' | 'email';

export function PersonalDataView({
  user,
  mobile,
  onChange,
  date,
}: {
  user: PersonalDetails;
  mobile: boolean;
  onChange: (user: PersonalDetails) => void;
  date: ReactNode;
}) {
  const id = useId();
  const [changes, setChanges] = useState<
    Partial<Pick<PersonalDetails, EditableField>>
  >({});
  const form = { ...user, ...changes };
  const [errors, setErrors] = useState({ name: '', email: '' });
  function save(key: EditableField) {
    const value = form[key].trim();
    const error =
      key === 'name' && !value
        ? 'Введите имя'
        : key === 'email' && value && !isValidEmail(value)
          ? 'Проверьте электронную почту'
          : '';
    setErrors((previous) => ({ ...previous, [key]: error }));
    if (error) return;
    setChanges((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (user[key] !== value) onChange({ ...user, [key]: value });
  }
  function input(
    key: 'name' | 'phone' | 'email',
    label: string,
    placeholder: string
  ) {
    return (
      <>
        <label style={visuallyHidden} htmlFor={id + key}>
          {label}
        </label>
        <MyTextInput
          id={id + key}
          value={form[key]}
          autoComplete="off"
          type={key === 'email' ? 'email' : 'text'}
          placeholder={placeholder}
          readOnly={key === 'phone'}
          func={(event: React.ChangeEvent<HTMLInputElement>) => {
            if (key === 'phone') return;
            setChanges({ ...changes, [key]: event.target.value });
            if (errors[key])
              setErrors((previous) => ({ ...previous, [key]: '' }));
          }}
          onBlur={() => key !== 'phone' && save(key)}
          onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Enter')
              (event.target as HTMLInputElement).blur();
          }}
        />
      </>
    );
  }
  const name = input('name', 'Имя', 'Имя');
  const email = input(
    'email',
    'Электронная почта',
    mobile ? 'Электронная @ почта' : 'name@mail.ru'
  );
  const toggle = (
    <ProfileSwitch
      label="Получать рассылки"
      mobile={mobile}
      checked={user.subscribed}
      onClick={() => onChange({ ...user, subscribed: !user.subscribed })}
    />
  );
  const warning = (error: string) =>
    error && (
      <span className="profile-field-error" role="alert">
        {error}
      </span>
    );
  if (mobile)
    return (
      <div className="profileData profileMain">
        <div className="dataItem profileMain">
          {name}
          <EditPencilMobile />
          {warning(errors.name)}
        </div>
        <div className="dataItem profileMain">
          <span className="itemSpan">{user.phone}</span>
          <LockMobile />
        </div>
        <div className="dataItem_ profileMain_">
          {date}
          {user.birthday ? (
            <LockMobile />
          ) : (
            <div className="dateText">Подарим промокод ко дню рождения</div>
          )}
        </div>
        <div className="dataItem profileMain">
          {email}
          <EditPencilMobile />
          {warning(errors.email)}
        </div>
        <div className="dataItem profileMain">
          <span
            className="itemSwitch"
            style={{
              color: user.subscribed ? 'rgba(0,0,0,.8)' : 'rgba(0,0,0,.4)',
            }}
          >
            Хочу получать рассылки с акциями, скидками и подарками
          </span>
          {toggle}
        </div>
      </div>
    );
  return (
    <>
      <Grid size={12} className="main_data">
        <div>
          <span>{user.name.charAt(0).toUpperCase() || <ProfileIconNew />}</span>
        </div>
        <div>
          <div style={{ marginTop: '.1vw' }}>{name}</div>
          <div style={{ marginTop: '-1.2vw' }}>
            {input('phone', 'Телефон', '')}
          </div>
          <div style={{ marginTop: '-1.2vw' }}>{email}</div>
          {warning([errors.name, errors.email].filter(Boolean).join('. '))}
        </div>
      </Grid>
      <Grid size={12} className="check_data">
        <div>
          <div>
            <span>Хочу получать рассылки с акциями и скидками</span>
            {toggle}
          </div>
        </div>
      </Grid>
      <Grid size={12} className="date_data">
        <div>
          <div>
            <span>Подарим промокод на бесплатный ролл ко дню рождения.</span>
          </div>
        </div>
        <div>
          <div>
            <span>Дата вашего рождения</span>
          </div>
          <div>{date}</div>
          <div>
            Дату рождения можно выбрать только один раз. Будьте внимательны, так
            как изменить её позже не получится.
          </div>
        </div>
      </Grid>
    </>
  );
}
