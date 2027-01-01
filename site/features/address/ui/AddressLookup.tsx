import { useProfileStore } from '@/site/entities/session';
import MyAutocomplete from '@/storefront/shared/ui/text-input/MyAutocomplete';
import useAddressInput from '@/site/features/address/model/useAddressInput';
import { AddressSearchView } from '@/storefront/features/profile/ui/AddressSearchView';

export function AddressInput({
  input,
  mobile = false,
}: {
  input: ReturnType<typeof useAddressInput>;
  mobile?: boolean;
}) {
  const streets = useProfileStore((store) => store.street_list);
  return (
    <MyAutocomplete
      placeholder="Улица и номер дома"
      data={streets ?? []}
      variant={mobile ? 'outlined' : 'standard'}
      matches={mobile}
      name={mobile ? 'customAddrChoose' : undefined}
      className={mobile ? 'address' : undefined}
      inputValue={input.addressInput ?? ''}
      onChange={input.select}
      onInputValueChange={input.changeInput}
      onCommit={input.commit}
    />
  );
}

export default function AddressLookup({ mobile = false }) {
  const [open, setOpen, city] = useProfileStore((store) => [
    store.openModalGetAddress,
    store.setActiveGetAddressModal,
    store.active_city,
  ]);
  const input = useAddressInput(open, city);
  return (
    <AddressSearchView
      open={open}
      mobile={mobile}
      input={<AddressInput input={input} mobile={mobile} />}
      onClose={() => {
        input.cancel();
        setOpen(false);
      }}
    />
  );
}
