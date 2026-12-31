import { useEffect, useState } from 'react';
import { PointCloseModal } from '@stories/widgets/home/ui/service-notice/PointCloseModal';
import { useCartStore } from '@/components/store';
import { getLocalStorageItem, setLocalStorageItem } from '@/utils/browserStorage';
import { getLocalDateString } from '@/utils/samaraEntranceWorksModal';

const storageKey = '7_9_may';

export default function ModalPointClose() {
  const [open, setOpen] = useState(false);
  const requested = useCartStore((state) => state.show_checkFreeDrive);

  useEffect(() => {
    const today = getLocalDateString();
    if (today >= '2025-05-07' && today <= '2025-05-09' &&
      getLocalStorageItem('setCity') && !getLocalStorageItem(storageKey)) {
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    if (requested === true) setOpen(true);
  }, [requested]);

  function close() {
    setLocalStorageItem(storageKey, 'show');
    setOpen(false);
  }

  return <PointCloseModal open={open} onClose={close} />;
}
