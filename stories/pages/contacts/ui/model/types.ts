import type { MapScenario } from '@stories/entities/contacts/model/locations';

export interface ContactsPageProps {
  city: string;
  onlineMap?: boolean;
  scenario?: MapScenario;
  onCityChange?: (city: string) => void;
}
