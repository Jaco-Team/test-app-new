import { useEffect, useState } from 'react';
import { VkInvite } from '@stories/widgets/home/ui/vk-modal/VkInvite';
import { useFooterStore, useHeaderStoreNew } from '@/components/store';
import { getLocalStorageItem, setLocalStorageItem } from '@/utils/browserStorage';

// Сохраняем исходное написание ключа для пользователей, уже закрывших приглашение.
const storageKey = 'modalGoupVK';

export default function ModalActiveVK({ city }) {
  const [open, setOpen] = useState(false);
  const choosingCity = useHeaderStoreNew((state) => state.openCityModal || state.openCityModalList);
  const href = useFooterStore((state) => state.linksCity === city ? state.links?.link_vk : undefined);

  useEffect(() => {
    setOpen(Boolean(getLocalStorageItem('setCity')) && !getLocalStorageItem(storageKey));
  }, []);

  function close() {
    setLocalStorageItem(storageKey, 'show');
    setOpen(false);
  }

  return <VkInvite href={href} open={open && !choosingCity} onClose={close} />;
}
