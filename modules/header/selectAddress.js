import { useHeaderStoreNew, useProfileStore } from '@/components/store';
import { SelectAddress } from '@stories/entities/contacts/ui/SelectAddress';

export default function HeaderAddressSelection() {
  const [open, setActive, list] = useHeaderStoreNew((state) => [
    state.openModalSelectAddress, state.setActiveModalSelectAddress, state.chooseAddrStreet,
  ]);
  const setAddress = useProfileStore((state) => state.setAddress);

  if (!open || !list?.length) return null;

  const close = () => setActive(false);
  return (
    <SelectAddress
      list={list}
      onClose={close}
      onSelect={(address) => {
        setAddress(address);
        close();
      }}
    />
  );
}
