import { useState } from 'react';
import { Button, Grid, List, ListItem, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { CloseIconMin, EditPencilMobile, HomeCartMobile } from '@/ui/Icons';
import { parseAddressInput } from '@/utils/streetAddress';
import { addressLabel, newAddress, type Address } from '@stories/entities/profile/model/demo';
import { AddressDialog, type AddressFailure, type AddressLoadState } from './AddressDialog';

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

function streetLabel(item: Address) {
  const parts = parseAddressInput(item.street);
  const street = parts ? parts.street + ', д. ' + parts.home : item.street;
  return street + (item.flat ? ', кв. ' + item.flat : '');
}

// modules/profile/address/addressMobile.js и таблица из profile/profilePC.jsx
export function Addresses({ mobile, city, addresses, onChange, loadState, failure, initialAddress, onlineMap }: Props) {
  const [draft, edit] = useState<Address | null>(initialAddress ?? null);
  const add = () => edit(newAddress(city));

  function commit(list: Address[], preferred?: number) {
    const primary = preferred ?? list.find(a => a.main)?.id ?? list[0]?.id;
    onChange(list.map(a => ({ ...a, main: a.id === primary })));
    edit(null);
  }
  function save(address: Address) {
    const next = address.id
      ? addresses.map(a => a.id === address.id ? address : a)
      : [...addresses, { ...address, id: Math.max(0, ...addresses.map(a => a.id)) + 1 }];
    const saved = address.id || next[next.length - 1].id;
    const main = address.main ? saved : next.find(a => a.id !== saved && a.main)?.id ?? next.find(a => a.id !== saved)?.id;
    commit(next, main);
  }
  const remove = (id: number) => commit(addresses.filter(a => a.id !== id));

  return <>
    {mobile ? <>
      <List aria-label="Мои адреса">{addresses.map((item, index) => <ListItem key={item.id} style={{
        background: item.main ? 'rgba(0,0,0,.05)' : undefined,
        borderTop: index === 0 ? '.25641vw solid rgba(0,0,0,.2)' : 'none',
      }}>
        <button type="button" className="profile-button containerSpan" onClick={() => edit(item)}>
          <span>{item.name && <span style={{ textTransform: 'uppercase' }}>{item.name}, </span>}{addressLabel(item)}</span>
          {item.main && <span className="circle" aria-label="Основной"><HomeCartMobile /></span>}
          <EditPencilMobile />
        </button>
      </ListItem>)}</List>
      <Button className="buttonAddress" variant="contained" onClick={add} aria-label="Добавить адрес">
        <span style={{ textTransform: 'capitalize' }}>Добавить</span><span>&nbsp;адрес</span>
      </Button>
    </> : <Grid size={12} className="addr_table">
      <Table aria-label="Мои адреса">
        <TableHead><TableRow>
          <TableCell colSpan={3} className="headTable">Мои адреса</TableCell>
          <TableCell colSpan={2} className="headAddTable">
            <button type="button" className="profile-button headAddTable__" onClick={add} aria-label="Добавить адрес"><span>Добавить</span></button>
          </TableCell>
        </TableRow></TableHead>
        <TableBody>{addresses.map(item => <TableRow key={item.id}>
          <TableCell>{item.city}</TableCell>
          <TableCell>{streetLabel(item)}</TableCell>
          <TableCell className={item.main ? 'ChooseAddr' : ''}>{item.main && <div>Основной</div>}</TableCell>
          <TableCell className="ChangeAddr">
            <button type="button" className="profile-button" onClick={() => edit(item)} aria-label={'Изменить ' + item.street}><span>Изменить</span></button>
          </TableCell>
          <TableCell><button type="button" className="profile-button" onClick={() => remove(item.id)} aria-label={'Удалить ' + item.street}><CloseIconMin /></button></TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </Grid>}
    {addresses.length === 0 && <p>Пока нет сохранённых адресов</p>}
    {draft && <AddressDialog onlineMap={onlineMap} address={draft} mobile={mobile} addresses={addresses} loadState={loadState} failure={failure}
      onClose={() => edit(null)} onSave={save} onRemove={() => remove(draft.id)} />}
  </>;
}
