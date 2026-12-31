import { cities } from '@stories/entities/contacts/model/locations';
import { useRef, useState } from 'react';
import { Button, Dialog, DialogContent, IconButton, MenuItem, SwipeableDrawer, TextField } from '@mui/material';
import { EditPencilMobile, HomeCartMobile, HomeModalAddrIcon, IconClose, PencilModalAddrIcon, VectorRightMobile } from '@/ui/Icons';
import { parseAddressInput } from '@/utils/streetAddress';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { CitySheet } from '@stories/entities/contacts/ui/CitySheet';
import { newAddress, streets, type Address } from '@stories/entities/profile/model/demo';
import { AddressMap } from './AddressMap';
import { suggestions } from '@stories/entities/profile/model/suggestions';
import { SelectAddress } from '@stories/entities/contacts/ui/SelectAddress';
import { AddressSearch } from './AddressSearch';
import { ProfileSwitch } from './PersonalData';
import './Addresses.scss';

export type AddressLoadState = 'loading' | 'error' | 'ready';
export type AddressFailure = 'verify' | 'house' | 'save';
type Props = {
  failure?: AddressFailure;
  onlineMap?: boolean;
  mobile: boolean;
  address: Address;
  addresses: Address[];
  loadState?: AddressLoadState;
  onClose: () => void;
  onSave: (address: Address) => void;
  onRemove: () => void;
};

const missing = 'Укажите улицу и номер дома, например: улица Маршала Жукова, 58';

// modules/profile/profile/modalAddr.jsx и modules/profile/address/modalAddressMobile.js.
export function AddressDialog({ mobile, address, addresses, loadState = 'ready', failure, onlineMap, onClose, onSave, onRemove }: Props) {
  const [draft, setDraft] = useState(address);
  const [notice, showNotice] = useState('');
  const blocked = useRef(false);
  function setNotice(message: string) {
    // Потеря фокуса и submit могут последовать в одном событии.
    blocked.current = Boolean(message);
    showNotice(message);
  }
  const pendingFailure = useRef(failure);
  const entranceNotice = useRef('');
  const [state, setState] = useState(loadState);
  const [panel, setPanel] = useState<'city' | 'street' | null>(null);
  const [matches, setMatches] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const title = draft.id ? 'Изменить адрес' : 'Новый адрес';
  const entranceChanged = !!draft.entrance && (draft.entrance !== address.entrance || draft.street !== address.street);
  const options = Array.from(new Set([
    ...(streets[draft.city] ?? []),
    ...addresses.filter(a => a.city === draft.city).map(a => a.street),
  ]));
  const variant = mobile ? 'outlined' : 'standard';
  const hint = entranceChanged && options.includes(draft.street)
    ? 'Дом найден. Точное расположение подъезда на карте не определено — указанный номер сохранится.'
    : '';

  function update(patch: Partial<Address>) {
    if ('street' in patch) setError('');
    setDraft(current => ({ ...current, ...patch }));
  }
  function changeCity(city: string) {
    if (city !== draft.city) {
      setDraft({ ...newAddress(city), id: address.id });
      setError('');
      setMatches([]);
    }
    setPanel(null);
  }
  function select(street: string) {
    update({ street });
    setMatches([]);
    setPanel(null);
  }
  function verify(text: string, save = false) {
    const value = text.trim();
    const results = value ? suggestions(value, options) : [];
    if (results.length > 1 && !options.includes(value)) {
      setMatches(results);
      return;
    }
    const street = options.includes(value) ? value : results[0];
    if (!street) {
      setError(parseAddressInput(value) ? 'Адрес не найден, или указан не точно' : missing);
      return;
    }
    if (!options.includes(value) && !parseAddressInput(value)) {
      setError(missing);
      return;
    }
    // Первый отказ оставляет форму открытой, повтор проверяет тот же адрес.
    if (blocked.current) return;
    if (pendingFailure.current === 'verify' || pendingFailure.current === 'house') {
      setNotice(pendingFailure.current === 'house'
        ? 'Найден другой номер дома. Проверьте адрес и уточните номер дома.'
        : 'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.');
      pendingFailure.current = undefined;
      return;
    }
    select(street);
    const key = [draft.city, street, draft.entrance].join('|');
    if (hint && entranceNotice.current !== key) {
      entranceNotice.current = key;
      setNotice(hint);
      return;
    }
    if (!save) return;
    if (pendingFailure.current === 'save') {
      pendingFailure.current = undefined;
      setNotice('Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.');
      return;
    }
    onSave({ ...draft, street });
  }
  function toggle(key: 'main' | 'intercom', label: string) {
    return <div className={mobile ? 'address_main' : 'chooseMain'}>
      <div className={mobile ? 'divGroup' : undefined}>
        <span>{label}</span>
        {key === 'main' && (mobile ? <div className="circleDiv"><HomeCartMobile /></div> : <div><HomeModalAddrIcon /></div>)}
      </div>
      <ProfileSwitch address label={label} mobile={mobile} checked={draft[key]} onClick={() => update({ [key]: !draft[key] })} />
    </div>;
  }

  const map = <div className="map">
    {state === 'loading' ? <p role="status">Загружаем адреса…</p> :
      state === 'error' ? <div role="alert">
        <p>Не удалось загрузить адреса. Проверьте интернет и попробуйте ещё раз.</p>
        <Button onClick={() => setState('ready')}>Повторить</Button>
      </div> : <AddressMap onlineMap={onlineMap} city={draft.city} street={draft.street} onSelect={select} />}
  </div>;
  const name = <div className={mobile ? 'address_name' : 'nameAddr'}>
    <TextField fullWidth variant={variant} size="small" placeholder={mobile ? 'Дать короткое название' : 'Новый адрес'}
      autoComplete="off" value={draft.name} onChange={event => update({ name: event.target.value })}
      slotProps={{ htmlInput: { 'aria-label': 'Название адреса' },
        input: { endAdornment: mobile ? undefined : <PencilModalAddrIcon /> } }} />
    {mobile && <EditPencilMobile />}
  </div>;
  const search = <AddressSearch key={draft.city} mobile={mobile} value={mobile ? query : draft.street}
    options={options} error={error} onCommit={value => verify(value)}
    onInput={text => { setError(''); if (mobile) setQuery(text); else update({ street: text }); }}
    onClose={() => { setPanel(null); setError(''); }} />;
  const submit = <Button type="submit" className={mobile ? 'address_button' : undefined}
    variant="contained" disabled={state !== 'ready'}><span>Сохранить</span></Button>;
  const form = <form className={mobile ? 'addressForm' : 'form'} noValidate
    onSubmit={event => { event.preventDefault(); if (state === 'ready') verify(draft.street, true); }}>
    {mobile ? <>
      <button type="button" className="address_city" aria-label={'Город, сейчас ' + draft.city}
        aria-haspopup="dialog" onClick={() => setPanel('city')}>
        <span>{draft.city}</span><VectorRightMobile />
      </button>
      <button type="button" className="address_city" aria-haspopup="dialog"
        onClick={() => { setQuery(draft.street); setError(''); setPanel('street'); }}>
        <span>{draft.street || 'Улица и номер дома'}</span><VectorRightMobile />
      </button>
    </> : <>
      {name}
      <div className="city">
        <TextField select size="small" fullWidth variant="standard" value={draft.city}
          slotProps={{ select: { SelectDisplayProps: { 'aria-label': 'Город' }, MenuProps: { className: 'city_menu' } } }}
          onChange={event => changeCity(event.target.value)}>
          {Object.keys(streets).map(city => <MenuItem key={city} value={city}>{city}</MenuItem>)}
        </TextField>
      </div>
      {search}
    </>}
    {!panel && error && <div className="address-error" role="alert">{error}</div>}
    <div className={mobile ? 'address_dop' : 'street_dop_2'}>
      {(['entrance', 'floor', 'flat'] as const).map((key, index) => {
        const label = ['Подъезд', 'Этаж', 'Квартира'][index];
        return <TextField key={key} type="number" variant={variant} size="small" placeholder={label}
          slotProps={{ htmlInput: { 'aria-label': label } }} value={draft[key]}
          onBlur={() => { if (key === 'entrance' && draft.street.trim()) verify(draft.street); }}
          onChange={event => update({ [key]: event.target.value })} />;
      })}
    </div>
    <div className={mobile ? 'address_comment' : 'comment'}>
      <TextField fullWidth variant={variant} size="small" autoComplete="off"
        placeholder={mobile ? 'Комментарий' : 'Комментарий курьеру'} value={draft.comment}
        slotProps={{ htmlInput: { 'aria-label': 'Комментарий курьеру', maxLength: 50 } }}
        onChange={event => update({ comment: event.target.value })} />
    </div>
    {toggle('intercom', 'Домофон работает')}
    {mobile && name}
    {toggle('main', 'Сделать главным')}
    {mobile ? submit : <div className="btnSave">{submit}</div>}
    {mobile && !!draft.id && <Button className="address_delete" variant="outlined" aria-label="Удалить адрес"
      onClick={onRemove}><span>Удалить</span></Button>}
  </form>;
  const close = <IconButton className="closeButton" onClick={onClose} aria-label="Закрыть"><IconClose /></IconButton>;

  return <>
    {mobile ? <SwipeableDrawer open anchor="bottom" disableSwipeToOpen onOpen={() => {}} onClose={onClose}
      id="AddressModalmodile" className="profile-dialog profile-address-dialog address-editor"
      slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}>
      <div className="ContainerAddressModal">{close}{map}{form}</div>
    </SwipeableDrawer> : <Dialog open className="profile-dialog profile-address-dialog address-editor modalAddrPC"
      onClose={onClose} slotProps={{ paper: { 'aria-label': title } }}>
      <DialogContent><div className="container">{close}<div className="mainGrid">{map}{form}</div></div></DialogContent>
    </Dialog>}
    {mobile && panel === 'city' && <CitySheet cities={cities} city={draft.city} onClose={() => setPanel(null)} onSelect={changeCity} />}
    {mobile && panel === 'street' && search}
    {notice && <ModalAlert message={notice} onClose={() => setNotice('')} />}
    {matches.length > 0 && <SelectAddress
      list={matches.map(street => ({ street, addressLine: `${draft.city}, ${street}` }))}
      onSelect={({ street }) => { setMatches([]); verify(street); }} onClose={() => setMatches([])} />}
  </>;
}
