import { useEffect, useState } from 'react';
import { SamaraEntranceWorksModal } from '@stories/widgets/home/ui/service-notice/SamaraEntranceWorksModal';
import {
  markSamaraEntranceWorksModalShown,
  shouldShowSamaraEntranceWorksModal,
} from '@/utils/samaraEntranceWorksModal';

export default function ModalSamaraEntranceWorks({ city }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(shouldShowSamaraEntranceWorksModal(city));
  }, [city]);

  function close() {
    markSamaraEntranceWorksModalShown();
    setOpen(false);
  }

  return <SamaraEntranceWorksModal open={open} onClose={close} />;
}
