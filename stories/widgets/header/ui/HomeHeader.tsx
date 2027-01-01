import { useState, type ComponentType, type ReactNode } from 'react';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import SiteLogo from '@/storefront/shared/ui/HeaderLogo';
import { SvgLogo } from '@/storefront/shared/ui/Icons';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { CityDialog } from '@stories/features/city/ui/CityDialog';
import {
  createAuthDemo,
  type AuthScenario,
} from '@stories/features/auth/model/authDemo';
import { customer } from '@stories/entities/profile/model/demo';
import { AuthDialog } from '@stories/features/auth/ui/auth-modal/AuthDialog';
import headerData from '@stories/fixtures/header.togliatti.json';
import {
  HeaderView,
  type HeaderSection,
  type HomeTarget,
} from '@/storefront/widgets/header/ui/HeaderView';
import './HomeHeader.scss';

export {
  ProfileTrigger,
  type HeaderSection,
  type HomeTarget,
} from '@/storefront/widgets/header/ui/HeaderView';

interface HomeHeaderProps {
  activeSection?: HeaderSection;
  basketOpen?: boolean;
  onCityClose?: () => void;
  city: string;
  onCityChange: (city: string) => void;
  cartTotal: number;
  cartCount: number;
  onCartOpen: () => void;
  onNavigate: (target: HomeTarget) => void;
  onCategory?: (id: string) => void;
  snowfall?: ReactNode;
  winter?: boolean;
  showCityConfirmation?: boolean;
  onDocument?: (slug: string) => void;
  authenticated?: boolean;
  profileName?: string;
  profileActive?: boolean;
  hasUpdates?: boolean;
  authOpen?: boolean;
  authScenario?: AuthScenario;
  onAuthOpenChange?: (open: boolean) => void;
  onSignIn?: (phone: string, registered: boolean) => void;
}

const HeaderLogo: ComponentType<{
  city: string;
  activePage: 'home';
  mobile: boolean;
}> = SiteLogo;
type Overlay = 'city' | 'cities' | 'auth' | null;

// Демонстрационные данные и диалоги остаются в витрине.
export function HomeHeader({
  city,
  activeSection = 'menu',
  basketOpen,
  onCityClose,
  onCityChange,
  cartTotal,
  cartCount,
  onCartOpen,
  onNavigate,
  onCategory,
  snowfall,
  winter = true,
  showCityConfirmation = false,
  onDocument,
  authenticated,
  onSignIn,
  profileName = customer.name,
  profileActive,
  hasUpdates,
  authOpen,
  onAuthOpenChange,
  authScenario,
}: HomeHeaderProps) {
  const [overlay, setOverlay] = useState<Overlay>(
    showCityConfirmation ? 'city' : null
  );
  const [localAuth, setSignedIn] = useState(false);
  const [auth] = useState(createAuthDemo);
  const signedIn = authenticated ?? localAuth;
  const showAuth = authOpen ?? overlay === 'auth';
  const close = () => setOverlay(null);
  function toggleAuth(open: boolean) {
    setOverlay(open && !onAuthOpenChange ? 'auth' : null);
    onAuthOpenChange?.(open);
  }
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const citySlug = city === 'Самара' ? 'samara' : 'togliatti';
  const logo = (
    <span className="home-header__logo">
      {/* У HeaderLogo свой ScrollLink. Соседняя кнопка возвращает к началу конкретной истории. */}
      <span inert>
        {winter ? (
          <HeaderLogo city={citySlug} activePage="home" mobile={mobile} />
        ) : (
          <a className={mobile ? undefined : 'logoHeaderPC'}>
            <SvgLogo />
          </a>
        )}
      </span>
      <button
        type="button"
        aria-label="Жако — на главную"
        onClick={() => onNavigate('home')}
      />
    </span>
  );

  return (
    <>
      <HeaderView
        mobile={mobile}
        logo={logo}
        snowfall={snowfall}
        city={city}
        cityOpen={overlay === 'city'}
        onCityOpen={() => setOverlay(mobile ? 'cities' : 'city')}
        activeSection={profileActive ? 'profile' : activeSection}
        onNavigate={onNavigate}
        categories={headerData.main_cat}
        onCategory={(_, item) =>
          onCategory ? onCategory(String(item.id)) : onNavigate('menu')
        }
        documentsBase={`https://jacofood.ru/${citySlug}`}
        allergensUrl={allergensUrl}
        onDocument={(slug, _, event) => {
          if (slug && onDocument) {
            event.preventDefault();
            onDocument(slug);
          }
        }}
        signedIn={signedIn}
        profileName={profileName}
        hasUpdates={hasUpdates}
        authOpen={showAuth}
        onProfile={() => (signedIn ? onNavigate('profile') : toggleAuth(true))}
        basketOpen={basketOpen}
        cartTotal={cartTotal}
        cartCount={cartCount}
        onCartOpen={onCartOpen}
      />
      {(overlay === 'city' || overlay === 'cities') && (
        <CityDialog
          city={city}
          onCityChange={onCityChange}
          onClose={() => {
            close();
            onCityClose?.();
          }}
          startWithList={overlay === 'cities'}
        />
      )}
      {showAuth && (
        <AuthDialog
          city={city}
          auth={auth}
          scenario={authScenario}
          onClose={() => toggleAuth(false)}
          onDocument={
            onDocument &&
            ((target) => {
              toggleAuth(false);
              onDocument(target);
            })
          }
          onAuthenticated={(phone) => {
            if (authenticated === undefined) setSignedIn(true);
            onSignIn?.(phone, auth.isRegistered(phone));
          }}
          onComplete={() => toggleAuth(false)}
        />
      )}
    </>
  );
}
