import type { SitePageProps } from '@/site/shared/model/siteTypes';
import ProfilePage from './ProfileShell';
import AddressBook from '@/site/features/address/ui/AddressBook';
import AddressModalMobile from '@/site/features/address/ui/modalAddressMobile';
import GetAddressMobile from '@/site/features/address/ui/modalGetAddressMobile';

export default function AddressPage({ page, city }: SitePageProps) {
  return (
    <ProfilePage page={page} city={city} section="address">
      {({ token }) => (
        <>
          <AddressBook mobile city={city} token={token} />
          <AddressModalMobile city={city} />
          <GetAddressMobile />
        </>
      )}
    </ProfilePage>
  );
}
