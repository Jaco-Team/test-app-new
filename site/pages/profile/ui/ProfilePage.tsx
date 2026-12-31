import type { UserProfile } from '@/site/entities/session/model/contracts';
import type { SitePageProps } from '@/site/shared/model/siteTypes';
import { BirthdayPicker } from '@stories/features/profile/ui/BirthdayPicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { MobileDatePicker } from '@mui/x-date-pickers/MobileDatePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV3';
import { ruRU } from '@mui/x-date-pickers/locales';
import { format, isValid, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { PersonalDataView } from '@stories/features/profile/ui/PersonalDataView';
import { useHeaderStoreNew, useProfileStore } from '@/site/entities/session';
import ProfilePage, { type ProfileContext } from './ProfileShell';
import AddressBook from '@/site/features/address/ui/AddressBook';

function Details({
  user,
  token,
  mobile,
  city,
}: ProfileContext & { city: string }) {
  const date = user?.date_bir_full && parseISO(user.date_bir_full);
  const details = {
    name: user?.name ?? '',
    phone: user?.login ?? '',
    email: user?.mail ?? '',
    subscribed: Number(user?.spam) === 1,
    birthday: date && isValid(date) ? date : null,
  };
  async function save(changes: Partial<UserProfile>) {
    if (!token || !user) return;
    const store = useProfileStore.getState();
    const saved = await store.updateUser('profile', city, token, changes);
    if (
      !saved &&
      store.sessionRevision === useProfileStore.getState().sessionRevision
    ) {
      useHeaderStoreNew
        .getState()
        .setActiveModalAlert(
          true,
          'Не удалось сохранить данные. Попробуйте ещё раз.',
          false
        );
    }
  }
  function saveBirthday(date: Date) {
    const value = format(date, 'yyyy-MM-dd');
    const [year, month, day] = value.split('-');
    save({
      date_bir_d: day,
      date_bir_m: month,
      date_bir_y: year,
      date_bir: value,
      date_bir_full: value,
    });
  }
  return (
    <>
      <PersonalDataView
        key={user?.id}
        mobile={mobile}
        user={details}
        date={
          <LocalizationProvider
            dateAdapter={AdapterDateFns}
            adapterLocale={ru}
            localeText={{
              ...ruRU.components.MuiLocalizationProvider.defaultProps
                .localeText,
              okButtonLabel: 'Выбрать',
            }}
          >
            <BirthdayPicker
              Picker={MobileDatePicker}
              mobile={mobile}
              birthday={details.birthday}
              onAccept={saveBirthday}
            />
          </LocalizationProvider>
        }
        onChange={(next) =>
          save({
            ...(next.name !== details.name && { name: next.name }),
            ...(next.email !== details.email && { mail: next.email }),
            ...(next.subscribed !== details.subscribed && {
              spam: Number(next.subscribed),
            }),
          })
        }
      />
      {!mobile && <AddressBook city={city} token={token} />}
    </>
  );
}

export default function Profile({ page, city }: SitePageProps) {
  return (
    <ProfilePage page={page} city={city} section="profile">
      {(props) => <Details {...props} city={city} />}
    </ProfilePage>
  );
}
