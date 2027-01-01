import type { Cafe } from '@/storefront/entities/contacts/model/contacts';

export interface MenuContactsProps {
  city: string;
  cities: string[];
  title: string;
  cafes: Cafe[];
  onCall?: () => void;
  selected?: Cafe;
  showZones: boolean;
  onSelect: (point: Cafe) => void;
  onCityChange: (city: string) => void;
  onToggle: () => void;
}
