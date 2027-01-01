import {
  parseAddressInput,
  sameAddressHouse,
} from '@/storefront/shared/lib/streetAddress';

function streetKey(text: string) {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/^ул(?:ица)?\.?\s*/u, '')
    .replace(/[,\s]+/g, ' ')
    .trim();
}

// Локальный поиск вместо getAddrList/check_street. Дом в конце строки сверяем целиком.
export function suggestions(query: string, options: string[]) {
  const address = parseAddressInput(query);
  const key = streetKey(address?.street ?? query);
  return options.filter((option) => {
    const parsed = parseAddressInput(option);
    return (
      streetKey(parsed?.street ?? option).includes(key) &&
      (!address || (parsed && sameAddressHouse(address.home, parsed.home)))
    );
  });
}
