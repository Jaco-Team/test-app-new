import { BirthdayPicker } from '@/storefront/features/profile/ui/BirthdayPicker';
import {
  PersonalDataView,
  type PersonalDetails,
} from '@/storefront/features/profile/ui/PersonalDataView';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { MobileDatePicker } from '@mui/x-date-pickers/MobileDatePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { ruRU } from '@mui/x-date-pickers/locales';
import { ru } from 'date-fns/locale';
import { BirthdayField } from '@stories/shared/ui/forms/BirthdayField';
import '@/storefront/features/profile/ui/PersonalData.scss';

type Props = {
  user: PersonalDetails;
  mobile: boolean;
  onChange: (user: PersonalDetails) => void;
};

export { ProfileSwitch } from '@/storefront/features/profile/ui/ProfileSwitch';

export function PersonalData({ user, mobile, onChange }: Props) {
  const date = (
    <LocalizationProvider
      dateAdapter={AdapterDateFns}
      adapterLocale={ru}
      localeText={{
        ...ruRU.components.MuiLocalizationProvider.defaultProps.localeText,
        okButtonLabel: 'Выбрать',
      }}
    >
      <BirthdayPicker
        Picker={MobileDatePicker}
        Field={BirthdayField}
        mobile={mobile}
        birthday={user.birthday}
        onAccept={(birthday) => onChange({ ...user, birthday })}
      />
    </LocalizationProvider>
  );
  return (
    <PersonalDataView
      user={user}
      mobile={mobile}
      onChange={onChange}
      date={date}
    />
  );
}
