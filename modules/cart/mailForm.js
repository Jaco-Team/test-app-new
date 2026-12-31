import {
  useCartStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/components/store.js';

import useMediaQuery from '@mui/material/useMediaQuery';
import { ReceiptEmailView } from '@stories/features/checkout/ui/home-fields/ReceiptEmailView';
import { roboto } from '@/ui/Font.js';
import { BREAKPOINTS } from '@/utils/breakpoints';

export default function MailForm({ cityName }) {
  const [userInfo, setUser, updateUser] = useProfileStore((state) => [
    state.userInfo,
    state.setUser,
    state.updateUser,
  ]);
  const [token] = useHeaderStoreNew((state) => [state?.token]);
  const isMobileMailForm = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );
  const [openMailForm, setMailForm] = useCartStore((state) => [
    state.openMailForm,
    state.setMailForm,
  ]);

  if (!openMailForm) return null;

  const saveData = async (mail) => {
    setUser({ ...userInfo, mail });
    await updateUser('profile', cityName, token);
    setMailForm(false);
  };

  return (
    <ReceiptEmailView
      mobile={isMobileMailForm}
      className={roboto.variable}
      email={userInfo?.mail}
      onClose={() => setMailForm(false)}
      onSave={saveData}
    />
  );
}
