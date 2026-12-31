import type { UserProfile } from '@/site/entities/session/model/contracts';
import type { ProfileSection } from '@stories/entities/profile/model/profile';
import type { SitePageProps } from '@/site/shared/model/siteTypes';
import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import Meta from '@/site/shared/ui/Meta';
import { useHeaderStoreNew, useProfileStore } from '@/site/entities/session';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import { ProfileView } from '@stories/widgets/profile/ui/ProfileView';

export interface ProfileContext {
  mobile: boolean;
  token: string;
  user?: UserProfile;
}

interface ProfileProps extends SitePageProps {
  section: ProfileSection;
  children?: (profile: ProfileContext) => ReactNode;
}

export default function ProfilePage({
  page,
  city,
  section,
  children,
}: ProfileProps) {
  const { replace, push } = useRouter();
  const mobile = useHomeMobileLayout();
  const [token, signOut] = useHeaderStoreNew((state) => [
    state.token,
    state.signOut,
  ]);
  const [user, initials, colors, orders, promos, load, session] =
    useProfileStore((state) => [
      state.userInfo,
      state.shortName,
      state.colorAccount,
      state.count_orders,
      state.count_promo,
      state.getUserInfo,
      state.sessionRevision,
    ]);
  const mobileOnly = section === 'account' || section === 'address';
  useEffect(() => {
    // Во время гидратации useMediaQuery ещё возвращает серверное значение.
    if (
      token &&
      mobileOnly &&
      !mobile &&
      !window.matchMedia(`(max-width: ${BREAKPOINTS.mobileMax}px)`).matches
    ) {
      replace('/' + city + '/profile');
    }
  }, [token, mobileOnly, mobile, city, replace]);
  const needsProfile = section === 'profile' || (mobileOnly && mobile);
  useEffect(() => {
    // Шапка могла уже получить профиль, пока загружался модуль страницы.
    if (token && needsProfile && useProfileStore.getState().city !== city) {
      void load('profile', city, token);
    }
  }, [needsProfile, city, token, load, session]);

  return (
    <Meta
      title={page?.title ?? ''}
      description={page?.description ?? ''}
      robots="noindex, nofollow"
    >
      {(!mobileOnly || mobile) && (
        <ProfileView
          key={session}
          current={section}
          mobile={mobile}
          Link={Link}
          baseUrl={'/' + city + '/'}
          user={{ name: user?.name ?? '', phone: user?.login ?? '' }}
          initials={initials}
          colors={colors}
          ordersActive={orders > 0}
          promosActive={promos > 0}
          onSignOut={() => {
            signOut(city);
            push('/' + city);
          }}
        >
          {children?.({ mobile, token, user })}
        </ProfileView>
      )}
    </Meta>
  );
}
