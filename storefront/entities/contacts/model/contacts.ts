export interface Cafe {
  addr: string;
  raion: string;
  phone: string;
  coord: number[];
  zones: number[][][];
}

export interface ContactsData {
  center: number[];
  points: Cafe[];
}

export interface MapResult {
  addr: string;
  coord: number[];
}

export interface AddressSuggestion {
  name: string;
  title: string;
  // Подсказка улицы без номера дома не даёт точку на карте.
  resolve?: () => Promise<MapResult | string>;
}

export type Suggest = (
  query: string
) => AddressSuggestion[] | Promise<AddressSuggestion[]>;
