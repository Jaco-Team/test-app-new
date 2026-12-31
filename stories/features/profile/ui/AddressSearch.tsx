import { useEffect, useState } from 'react';
import { Autocomplete, SwipeableDrawer, TextField } from '@mui/material';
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
      slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, 'aria-label': label } }} />} />;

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
