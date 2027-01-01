import { parseAddressInput } from '@/storefront/shared/lib/streetAddress';
import {
  cityName,
  locations,
} from '@stories/entities/contacts/model/locations';
import { houses } from '@stories/entities/profile/model/demo';
import { suggestions } from '@stories/entities/profile/model/suggestions';

import type { AddressSuggestion } from '@/storefront/entities/contacts/model/contacts';

function streetLabel(street: string) {
  const name = street.replace(/^ул\.\s*/i, '');
  if (name === 'Цветной') return 'Цветной бульвар';
  if (name === 'Металлургов') return 'проспект Металлургов';
  return name.endsWith('ая') ? name + ' улица' : 'улица ' + name;
}

// Локальные ответы подсказок и проверки дома. Поиск по адресу кафе не выбирает само кафе.
export function addressSuggestions(
  city: string,
  value: string
): AddressSuggestion[] {
  const current = cityName(city);
  const title = current + ', Самарская область';
  const query = value
    .trim()
    .replace(', ' + title, '')
    .replace(/^(?:улица|проспект)\s+|\s+(?:улица|бульвар)(?=,|\s+\d|$)/giu, '');
  if (query.length < 2) return [];
  const options = [...houses[current], ...locations(city).points];
  const needsHouse = !parseAddressInput(query);
  const matches = suggestions(
    query,
    options.map((item) => item.addr)
  );
  const result: AddressSuggestion[] = [];
  for (const { addr, coord } of options) {
    if (!matches.includes(addr)) continue;
    const parsed = parseAddressInput(addr);
    if (!parsed) continue;
    const street = streetLabel(parsed.street);
    if (needsHouse && !result.some((option) => option.name === street)) {
      result.push({ name: street, title });
    }
    result.push({
      name: street + ', ' + parsed.home,
      title,
      resolve: async () => {
        await new Promise((resolve) => setTimeout(resolve, 350));
        return { addr, coord };
      },
    });
  }
  return result.slice(0, 7);
}
