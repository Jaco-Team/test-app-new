import { getAddressLabel } from '@/site/shared/lib/streetAddress';
import { useProfileStore } from '@/site/entities/session';
import { AddressList } from '@/storefront/features/profile/ui/AddressList';
import { newAddress } from '@/storefront/entities/profile/model/profile';

export default function AddressBook({
  mobile = false,
  city,
  token,
}: {
  mobile?: boolean;
  city: string;
  token: string;
}) {
  const [streets, openMobile, openDesktop, remove] = useProfileStore(
    (state) => [
      state.streets,
      state.setActiveAddressModal,
      state.openModalAddr,
      state.delAddr,
    ]
  );
  const addresses = (streets ?? []).map((item) => ({
    ...newAddress(item.city_name ?? ''),
    id: Number(item.id),
    name: item.addr_name ?? '',
    street: getAddressLabel({
      ...item,
      street: item.street || item.name_street,
    }),
    flat: item.kv ?? '',
    main: Number(item.is_main) === 1,
  }));
  function open(address?: { id: string | number }) {
    const id = address?.id ?? 0;
    const target =
      streets?.find((item) => Number(item.id) === Number(id))?.city ?? city;
    if (mobile) openMobile(true, id, target);
    else openDesktop(id, target);
  }
  return (
    <AddressList
      addresses={addresses}
      mobile={mobile}
      add={() => open()}
      edit={open}
      remove={(id) => remove(id, token)}
    />
  );
}
