import { useEffect, useRef, useState } from 'react';
import { parseAddressInput } from '@/storefront/shared/lib/streetAddress';
import type {
  AddressSuggestion,
  MapResult,
  Suggest,
} from '@/storefront/entities/contacts/model/contacts';

const incomplete = 'Укажите улицу и номер дома';
const notFound = 'Адрес не найден, или указан не точно';

interface MapSearchProps {
  suggest: Suggest;
  initialOptions?: AddressSuggestion[];
  onResult: (result?: MapResult) => void;
  initial?: {
    value: string;
    state: 'suggestions' | 'filled' | 'loading' | 'incomplete' | 'not-found';
  };
}

export function MapSearch({
  suggest,
  onResult,
  initial,
  initialOptions = [],
}: MapSearchProps) {
  const [query, setQuery] = useState(initial?.value ?? '');
  const [options, setOptions] = useState(initialOptions);
  const [selected, setSelected] = useState<AddressSuggestion>();
  const [error, setError] = useState(
    initial?.state === 'incomplete'
      ? incomplete
      : initial?.state === 'not-found'
        ? notFound
        : ''
  );
  const [busy, setBusy] = useState(initial?.state === 'loading');
  const pending = useRef<number | undefined>(undefined);
  const request = useRef(0);

  function cancel() {
    window.clearTimeout(pending.current);
    request.current++;
  }
  useEffect(() => cancel, []);

  function update(text: string) {
    cancel();
    setBusy(false);
    setQuery(text);
    setError('');
    setSelected(undefined);
    setOptions([]);
    if (text.trim().length >= 2) {
      const id = request.current;
      pending.current = window.setTimeout(async () => {
        try {
          const values = await suggest(text.trim());
          if (id === request.current) setOptions(values);
        } catch {
          if (id === request.current)
            setError('Не удалось загрузить подсказки');
        }
      }, 300);
    }
  }

  async function search(option?: AddressSuggestion) {
    const text = query.trim();
    if (!text) return;
    cancel();
    const id = request.current;
    setOptions([]);
    setError('');
    setBusy(true);
    try {
      const candidate =
        option ?? (text.length >= 2 ? (await suggest(text))[0] : undefined);
      if (id !== request.current) return;
      if (!candidate?.resolve) {
        setError(!candidate && parseAddressInput(text) ? notFound : incomplete);
        return;
      }
      const result = await candidate.resolve();
      if (id !== request.current) return;
      if (typeof result === 'string') setError(result || notFound);
      else onResult(result);
    } catch {
      if (id === request.current)
        setError('Не удалось проверить адрес. Попробуйте ещё раз.');
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  function select(option: AddressSuggestion) {
    setSelected(option);
    setQuery([option.name, option.title].filter(Boolean).join(', '));
    search(option);
  }

  return (
    <form
      className="contactsMapSearch"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) search(selected ?? options[0]);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        if (!busy) cancel();
        setOptions([]);
      }}
    >
      <div className="contactsMapSearchRow">
        <input
          type="text"
          value={query}
          placeholder="Введите адрес"
          aria-label="Поиск адреса"
          autoComplete="off"
          onChange={(event) => update(event.target.value)}
        />
        {query && (
          <button
            type="button"
            className="contactsMapSearchClear"
            aria-label="Очистить адрес"
            onClick={() => {
              update('');
              onResult();
            }}
          >
            ×
          </button>
        )}
        <button
          type="submit"
          className="contactsMapSearchSubmit"
          disabled={busy}
        >
          {busy ? 'Поиск...' : 'Найти'}
        </button>
      </div>
      {options.length > 0 && (
        <div className="contactsMapSearchSuggest">
          {options.map((option, index) => (
            <button
              type="button"
              key={option.name + index}
              onClick={() => select(option)}
            >
              <strong>{option.name}</strong>
              <span>{option.title}</span>
            </button>
          ))}
        </div>
      )}
      {error && (
        <div role="alert" className="contactsMapSearchMessage">
          {error}
        </div>
      )}
    </form>
  );
}
