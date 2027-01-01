import type {
  Cafe,
  Suggest,
} from '@/storefront/entities/contacts/model/contacts';

export interface MapProps {
  center: number[];
  cafes: Cafe[];
  onlineMap?: boolean;
  pending?: boolean;
  suggest: Suggest;
  locate: () => Promise<number[]>;
  onLocationError: () => void;
  onDeselect?: () => void;
  selected?: Cafe;
  showZones: boolean;
  onSelect: (point: Cafe) => void;
}
