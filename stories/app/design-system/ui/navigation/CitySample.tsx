import { cities } from '@stories/entities/contacts/model/locations';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { ContactCity } from '@/storefront/features/contacts/ui/contacts-menu/MenuContacts';
import './CitySample.scss';

export function CitySample({
  city,
  onSelect,
}: {
  city: string;
  onSelect: (name: string) => void;
}) {
  const mobile = useHomeMobileLayout();
  return (
    <div className="store-contacts ds-city-sample">
      <div className={mobile ? 'ContactsMobile' : 'Contact_'}>
        <div className={mobile ? 'ContactsMobileContainer' : 'Contact'}>
          <ContactCity
            cities={cities}
            mobile={mobile}
            city={city}
            onCityChange={onSelect}
          />
        </div>
      </div>
    </div>
  );
}
