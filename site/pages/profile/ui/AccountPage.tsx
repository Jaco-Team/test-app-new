import type { SitePageProps } from '@/site/shared/model/siteTypes';
import ProfilePage from './ProfileShell';

export default function AccountPage(props: SitePageProps) {
  return <ProfilePage {...props} section="account" />;
}
