import type { Cafe, MapScenario } from '@stories/entities/contacts/model/locations';

export interface MapProps {
  city: string;
  cafes?: Cafe[];
  onlineMap?: boolean;
  scenario?: MapScenario;
  onDeselect?: () => void;
  selected?: Cafe;
  showZones: boolean;
  onSelect: (point: Cafe) => void;
}
