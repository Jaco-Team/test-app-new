import { cities } from '@stories/entities/contacts/model/locations';
import {
  CityDialogContent,
  type CityDialogProps,
} from '@/storefront/features/city/ui/CityDialogContent';

export function CityDialog(props: Omit<CityDialogProps, 'cities'>) {
  return <CityDialogContent {...props} cities={cities} />;
}
