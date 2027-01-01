import { useState } from 'react';
import { AddressList } from '@/storefront/features/profile/ui/AddressList';
import { newAddress, type Address } from '@stories/entities/profile/model/demo';
import {
  AddressDialog,
  type AddressFailure,
  type AddressLoadState,
} from './AddressDialog';

type Props = {
  mobile: boolean;
  city: string;
  addresses: Address[];
  onChange: (addresses: Address[]) => void;
  loadState?: AddressLoadState;
  failure?: AddressFailure;
  initialAddress?: Address;
  onlineMap?: boolean;
};

export function Addresses({
  mobile,
  city,
  addresses,
  onChange,
  loadState,
  failure,
  initialAddress,
  onlineMap,
}: Props) {
  const [draft, edit] = useState<Address | null>(initialAddress ?? null);
  const add = () => edit(newAddress(city));

  function commit(list: Address[], preferred?: number) {
    const primary = preferred ?? list.find((a) => a.main)?.id ?? list[0]?.id;
    onChange(list.map((a) => ({ ...a, main: a.id === primary })));
    edit(null);
  }
  function save(address: Address) {
    const next = address.id
      ? addresses.map((a) => (a.id === address.id ? address : a))
      : [
          ...addresses,
          { ...address, id: Math.max(0, ...addresses.map((a) => a.id)) + 1 },
        ];
    const saved = address.id || next[next.length - 1].id;
    const main = address.main
      ? saved
      : (next.find((a) => a.id !== saved && a.main)?.id ??
        next.find((a) => a.id !== saved)?.id);
    commit(next, main);
  }
  const remove = (id: number) => commit(addresses.filter((a) => a.id !== id));

  return (
    <>
      <AddressList
        mobile={mobile}
        addresses={addresses}
        add={add}
        edit={edit}
        remove={remove}
      />
      {draft && (
        <AddressDialog
          onlineMap={onlineMap}
          address={draft}
          mobile={mobile}
          addresses={addresses}
          loadState={loadState}
          failure={failure}
          onClose={() => edit(null)}
          onSave={save}
          onRemove={() => remove(draft.id)}
        />
      )}
    </>
  );
}
