import { cities } from '@stories/entities/contacts/model/locations';
import { CityDialogContent, type CityDialogProps } from './CityDialogContent';

export function CityDialog(props: Omit<CityDialogProps, 'cities'>) {
  return <CityDialogContent {...props} cities={cities} />;
}
