import dynamic from 'next/dynamic';
import { useHeaderStoreNew } from '@/site/entities/session';

const ModalAlert = dynamic(
  () =>
    import('@/storefront/shared/ui/alert/ModalAlert').then(
      (view) => view.ModalAlert
    ),
  { ssr: false }
);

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
