import { useEffect, useRef } from 'react';
import {
  useCartStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';

import useMediaQuery from '@mui/material/useMediaQuery';
import { ReceiptEmailView } from '@/storefront/features/checkout/ui/home-fields/ReceiptEmailView';
import { roboto } from '@/storefront/shared/ui/Font';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';

export default function MailForm({ cityName }: { cityName: string }) {
  const [userInfo, revision, updateUser] = useProfileStore((state) => [
    state.userInfo,
    state.sessionRevision,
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
  const request = useRef<symbol | null>(null);
  useEffect(
    () => () => {
      request.current = null;
    },
    [openMailForm, revision, cityName]
  );

  if (!openMailForm) return null;

  const saveData = async (mail: string) => {
    const id = Symbol();
    request.current = id;
    const saved = await updateUser('profile', cityName, token, { mail }).catch(
      () => false
    );
    if (request.current !== id) return false;
    request.current = null;
    if (
      !saved ||
      !useCartStore.getState().openMailForm ||
      useProfileStore.getState().sessionRevision !== revision
    )
      return false;
    setMailForm(false);
    return true;
  };

  return (
    <ReceiptEmailView
      key={revision}
      mobile={isMobileMailForm}
      className={roboto.variable}
      email={userInfo?.mail}
      onClose={() => {
        request.current = null;
        useCartStore.getState().setContinueCheckoutAfterEmail(false);
        setMailForm(false);
      }}
      onSave={saveData}
    />
  );
}
