import { useState } from 'react';
import { useHydrated } from '@/site/shared/lib/useHydrated';
import { VkInvite } from '@stories/widgets/home/ui/vk-modal/VkInvite';
import { useFooterStore, useHeaderStoreNew } from '@/site/entities/session';
import {
  getLocalStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';

// Сохраняем исходное написание ключа для пользователей, уже закрывших приглашение.
const storageKey = 'modalGoupVK';

export default function ModalActiveVK({ city }: { city: string }) {
  const [dismissed, setDismissed] = useState(false);
  const choosingCity = useHeaderStoreNew(
    (state) => state.openCityModal || state.openCityModalList
  );
  const href = useFooterStore((state) =>
    state.linksCity === city ? state.links?.link_vk : undefined
  );

  const hydrated = useHydrated();
  const open =
    hydrated &&
    !dismissed &&
    Boolean(getLocalStorageItem('setCity')) &&
    !getLocalStorageItem(storageKey);

  function close() {
    setLocalStorageItem(storageKey, 'show');
    setDismissed(true);
  }

  if (!href) return null;
  return <VkInvite href={href} open={open && !choosingCity} onClose={close} />;
}
