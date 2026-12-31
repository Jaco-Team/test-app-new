import type { Cafe } from '@stories/entities/contacts/model/locations';

export interface MenuContactsProps {
  city: string;
  cafes?: Cafe[];
  selected?: Cafe;
  showZones: boolean;
  onSelect: (point: Cafe) => void;
  onCityChange: (city: string) => void;
  onToggle: () => void;
}
