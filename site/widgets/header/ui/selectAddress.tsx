import { useHeaderStoreNew, useProfileStore } from '@/site/entities/session';
import { SelectAddress } from '@/storefront/entities/contacts/ui/SelectAddress';

export default function HeaderAddressSelection() {
  const [open, setActive, list] = useHeaderStoreNew((state) => [
    state.openModalSelectAddress,
    state.setActiveModalSelectAddress,
    state.chooseAddrStreet,
  ]);
  const setAddress = useProfileStore((state) => state.setAddress);

  if (!open || !list?.length) return null;

  const close = () => setActive(false);
  return (
    <SelectAddress
      list={list.map((address) => ({
        ...address,
        addressLine: address.addressLine ?? address.name ?? '',
      }))}
      onClose={close}
      onSelect={(address) => {
        setAddress(address);
        close();
      }}
    />
  );
}
