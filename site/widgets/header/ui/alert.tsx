import { useHeaderStoreNew } from '@/site/entities/session';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';

export default function HeaderAlert() {
  const [open, message, success, setActive] = useHeaderStoreNew((state) => [
    state.openModalAlert,
    state.textAlert,
    state.statusAlert,
    state.setActiveModalAlert,
  ]);

  if (!open) return null;
  return (
    <ModalAlert
      key={message}
      message={message}
      success={Boolean(success)}
      onClose={() => setActive(false, '', false)}
    />
  );
}
