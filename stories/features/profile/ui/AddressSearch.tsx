import { useEffect, useState } from 'react';
import { Autocomplete, Dialog, DialogContent, IconButton, List, ListItem, SwipeableDrawer, TextField } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import { suggestions } from '@stories/entities/profile/model/suggestions';

interface SearchProps {
  mobile: boolean;
  options: string[];
  value: string;
  error: string;
  onInput: (text: string) => void;
  onCommit: (text: string) => void;
  onClose: () => void;
}

const label = 'Улица и номер дома';

export function AddressSearch({ mobile, options, value, error, onInput, onCommit, onClose }: SearchProps) {
  const [query, setQuery] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(value), 350);
    return () => window.clearTimeout(timer);
  }, [value]);

  const input = <Autocomplete freeSolo fullWidth size="small" options={options} inputValue={value}
    clearText="Очистить" handleHomeEndKeys
    filterOptions={list => query === value ? suggestions(query, list) : []}
    onInputChange={(_, text, reason) => { if (reason === 'input' || reason === 'clear') onInput(text); }}
    onChange={(_, text, reason) => { if (text && reason !== 'clear') onCommit(text); }}
    onKeyDown={event => {
      if (event.key !== 'Enter' || (event.target as HTMLElement).getAttribute('aria-activedescendant')) return;
      event.preventDefault();
      event.defaultMuiPrevented = true;
      onCommit(value);
    }}
    onBlur={event => {
      if (event.target.tagName === 'INPUT' && value.trim() && !event.relatedTarget?.closest('.Line')) onCommit(value);
    }}
    renderOption={({ key, ...props }, option) => <li key={key} {...props}><span>{option}</span></li>}
    slotProps={{ paper: { className: mobile ? 'autocompleteMobile' : 'autocompletePC' } }}
    renderInput={params => <TextField {...params} error={!!error}
      variant={mobile ? 'outlined' : 'standard'} placeholder={label}
      inputProps={{ ...params.inputProps, 'aria-label': label }} />} />;

  if (!mobile) return <div className="street">{input}</div>;
  return <SwipeableDrawer open anchor="bottom" disableSwipeToOpen onClose={onClose} onOpen={() => {}}
    id="addressGetModalmodile" className="profile-dialog profile-address-dialog address-search"
    slotProps={{ paper: { role: 'dialog', 'aria-label': 'Адрес доставки' } }}>
    <div className="ContainerGetAddressModal">
      <button type="button" className="Line" aria-label="Закрыть поиск" onClick={onClose} />
      <span className="login">Адрес доставки</span>
      <div className="address">{input}</div>
      {error && <div className="address-error" role="alert">{error}</div>}
    </div>
  </SwipeableDrawer>;
}

// modules/header/selectAddress.js
export function AddressChoices({ mobile, city, options, onSelect, onClose }: {
  mobile: boolean; city: string; options: string[]; onSelect: (street: string) => void; onClose: () => void;
}) {
  const title = 'Выбор адреса';
  const list = <List>{options.map(option => <ListItem key={option}>
    <button className="profile-button" type="button" onClick={() => onSelect(option)}>
      <span>{city}, {option}</span>
    </button>
  </ListItem>)}</List>;
  return mobile ? <SwipeableDrawer open anchor="bottom" disableSwipeToOpen onClose={onClose} onOpen={() => {}}
    id="modalSelectMobile" className="profile-dialog address-choices"
    slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}>
    <div className="ContainerList">
      <button type="button" className="Line" aria-label="Закрыть варианты" onClick={onClose} />
      <div className="loginHeader"><span>{title}</span></div>
      {list}
    </div>
  </SwipeableDrawer> : <Dialog open className="profile-dialog address-choices modalSelectPC"
    onClose={onClose} slotProps={{ paper: { 'aria-label': title } }}>
    <DialogContent>
      <IconButton className="iconBTN" onClick={onClose} aria-label="Закрыть варианты"><IconClose /></IconButton>
      <div className="container"><span>{title}</span>{list}</div>
    </DialogContent>
  </Dialog>;
}
