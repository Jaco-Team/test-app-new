import { cities } from '@stories/entities/contacts/model/locations';
import { useRef, useState } from 'react';
import {
  AddressEditor,
  type AddressLoadState,
} from '@/storefront/features/profile/ui/AddressEditor';
import { parseAddressInput } from '@/storefront/shared/lib/streetAddress';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { CitySheet } from '@/storefront/entities/contacts/ui/CitySheet';
import {
  newAddress,
  streets,
  type Address,
} from '@stories/entities/profile/model/demo';
import { AddressMap } from './AddressMap';
import { suggestions } from '@stories/entities/profile/model/suggestions';
import { SelectAddress } from '@/storefront/entities/contacts/ui/SelectAddress';
import { AddressSearch } from './AddressSearch';
import '@/storefront/features/profile/ui/Addresses.scss';

export type { AddressLoadState };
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

const missing =
  'Укажите улицу и номер дома, например: улица Маршала Жукова, 58';

export function AddressDialog({
  mobile,
  address,
  addresses,
  loadState = 'ready',
  failure,
  onlineMap,
  onClose,
  onSave,
  onRemove,
}: Props) {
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
  const entranceChanged =
    !!draft.entrance &&
    (draft.entrance !== address.entrance || draft.street !== address.street);
  const options = Array.from(
    new Set([
      ...(streets[draft.city] ?? []),
      ...addresses.filter((a) => a.city === draft.city).map((a) => a.street),
    ])
  );
  const hint =
    entranceChanged && options.includes(draft.street)
      ? 'Дом найден. Точное расположение подъезда на карте не определено — указанный номер сохранится.'
      : '';

  function update(patch: Partial<Address>) {
    if ('street' in patch) setError('');
    setDraft((current) => ({ ...current, ...patch }));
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
      setError(
        parseAddressInput(value)
          ? 'Адрес не найден, или указан не точно'
          : missing
      );
      return;
    }
    if (!options.includes(value) && !parseAddressInput(value)) {
      setError(missing);
      return;
    }
    // Первый отказ оставляет форму открытой, повтор проверяет тот же адрес.
    if (blocked.current) return;
    if (
      pendingFailure.current === 'verify' ||
      pendingFailure.current === 'house'
    ) {
      setNotice(
        pendingFailure.current === 'house'
          ? 'Найден другой номер дома. Проверьте адрес и уточните номер дома.'
          : 'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.'
      );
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
  const search = (
    <AddressSearch
      key={draft.city}
      mobile={mobile}
      value={mobile ? query : draft.street}
      options={options}
      error={error}
      onCommit={(value) => verify(value)}
      onInput={(text) => {
        setError('');
        if (mobile) setQuery(text);
        else update({ street: text });
      }}
      onClose={() => {
        setPanel(null);
        setError('');
      }}
    />
  );
  return (
    <>
      <AddressEditor
        mobile={mobile}
        draft={draft}
        update={update}
        cities={Object.keys(streets)}
        changeCity={changeCity}
        openCity={() => setPanel('city')}
        openStreet={() => {
          setQuery(draft.street);
          setError('');
          setPanel('street');
        }}
        search={search}
        map={
          <AddressMap
            onlineMap={onlineMap}
            city={draft.city}
            street={draft.street}
            onSelect={select}
          />
        }
        state={state}
        retry={() => setState('ready')}
        error={panel ? '' : error}
        onClose={onClose}
        onRemove={onRemove}
        onSubmit={() => verify(draft.street, true)}
        onVerify={() => verify(draft.street)}
      />
      {mobile && panel === 'city' && (
        <CitySheet
          cities={cities}
          city={draft.city}
          onClose={() => setPanel(null)}
          onSelect={changeCity}
        />
      )}
      {mobile && panel === 'street' && search}
      {notice && <ModalAlert message={notice} onClose={() => setNotice('')} />}
      {matches.length > 0 && (
        <SelectAddress
          list={matches.map((street) => ({
            street,
            addressLine: `${draft.city}, ${street}`,
          }))}
          onSelect={({ street }) => {
            setMatches([]);
            verify(street);
          }}
          onClose={() => setMatches([])}
        />
      )}
    </>
  );
}
