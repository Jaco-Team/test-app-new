import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import { useFirstOpen } from '@/site/shared/lib/useFirstOpen';
import { useFooterStore, useHeaderStoreNew } from '@/site/entities/session';
import {
  getLocalStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';

// Сохраняем исходное написание ключа для пользователей, уже закрывших приглашение.
const storageKey = 'modalGoupVK';
const VkInvite = dynamic(
  () =>
    import('@/storefront/widgets/home/ui/vk-modal/VkInvite').then(
      (view) => view.VkInvite
    ),
  { ssr: false }
);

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
    !choosingCity &&
    !dismissed &&
    Boolean(getLocalStorageItem('setCity')) &&
    !getLocalStorageItem(storageKey);
  const mounted = useFirstOpen(open && Boolean(href));

  function close() {
    setLocalStorageItem(storageKey, 'show');
    setDismissed(true);
  }

  if (!mounted || !href) return null;
  return <VkInvite href={href} open={open} onClose={close} />;
}
