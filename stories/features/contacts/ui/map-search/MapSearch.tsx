import { useEffect, useRef, useState } from 'react';
import { parseAddressInput } from '@/utils/streetAddress';
import { addressSuggestions, type AddressSuggestion, type MapResult } from './addresses';

const incomplete = 'Укажите улицу и номер дома';
const notFound = 'Адрес не найден, или указан не точно';

interface MapSearchProps {
  city: string;
  onResult: (result?: MapResult) => void;
  initial?: { value: string; state: 'suggestions' | 'filled' | 'loading' | 'incomplete' | 'not-found' };
}

export function MapSearch({ city, onResult, initial }: MapSearchProps) {
  const [query, setQuery] = useState(initial?.value ?? '');
  const [options, setOptions] = useState<AddressSuggestion[]>(() =>
    initial?.state === 'suggestions' ? addressSuggestions(city, initial.value) : []);
  const [selected, setSelected] = useState<AddressSuggestion>();
  const [error, setError] = useState(initial?.state === 'incomplete' ? incomplete : initial?.state === 'not-found' ? notFound : '');
  const [busy, setBusy] = useState(initial?.state === 'loading');
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);

  function update(text: string) {
    window.clearTimeout(pending.current);
    setBusy(false);
    setQuery(text);
    setError('');
    setSelected(undefined);
    setOptions([]);
    if (text.trim().length >= 2) {
      pending.current = window.setTimeout(() => setOptions(addressSuggestions(city, text)), 300);
    }
  }

  function search(option?: AddressSuggestion) {
    if (!query.trim()) return;
    window.clearTimeout(pending.current);
    setOptions([]);
    if (option ? !option.result : !parseAddressInput(query)) {
      setBusy(false);
      setError(incomplete);
      return;
    }
    setError('');
    setBusy(true);
    pending.current = window.setTimeout(() => {
      setBusy(false);
      if (option?.result) onResult(option.result);
      else setError(notFound);
    }, 350);
  }

  function select(option: AddressSuggestion) {
    setSelected(option);
    setQuery([option.name, option.title].filter(Boolean).join(', '));
    search(option);
  }

  return (
    <form className="contactsMapSearch" onSubmit={event => {
      event.preventDefault();
      if (!busy) search(selected ?? options[0] ?? addressSuggestions(city, query)[0]);
    }} onKeyDown={event => {
      if (event.key !== 'Escape') return;
      if (!busy) window.clearTimeout(pending.current);
      setOptions([]);
    }}>
      <div className="contactsMapSearchRow">
        <input type="text" value={query} placeholder="Введите адрес" aria-label="Поиск адреса" autoComplete="off"
          onChange={event => update(event.target.value)} />
        {query && (
          <button type="button" className="contactsMapSearchClear" aria-label="Очистить адрес"
            onClick={() => { update(''); onResult(); }}>×</button>
        )}
        <button type="submit" className="contactsMapSearchSubmit" disabled={busy}>{busy ? 'Поиск...' : 'Найти'}</button>
      </div>
      {options.length > 0 && (
        <div className="contactsMapSearchSuggest">
          {options.map(option => (
            <button type="button" key={option.name} onClick={() => select(option)}>
              <strong>{option.name}</strong><span>{option.title}</span>
            </button>
          ))}
        </div>
      )}
      {error && <div role="alert" className="contactsMapSearchMessage">{error}</div>}
    </form>
  );
}
