import { useMemo, useRef, useState } from 'react';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import type { ProfileSection } from '@stories/entities/profile/model/demo';
import {
  storefrontSessionKey,
  useDemoSession,
} from '@stories/entities/profile/model/useDemoSession';
import type { HomeTarget } from '@stories/widgets/header/ui/HomeHeader';
import {
  StoreLayout,
  type StoreLayoutProps,
} from '@stories/widgets/store-layout/ui/StoreLayout';
import { cityCatalog } from '../model/storeCatalog';
import {
  HomeCatalog,
  type HomeCatalogProps,
  type CatalogHandle,
} from './HomeCatalog';

interface HomePageProps
  extends
    HomeCatalogProps,
    Pick<
      StoreLayoutProps,
      | 'city'
      | 'showCookie'
      | 'showCityConfirmation'
      | 'showVk'
      | 'snowfall'
      | 'initialCounts'
      | 'initialBasket'
      | 'cartRecommendationIds'
      | 'authScenario'
    > {
  initialAuth?: boolean;
  rememberAuth?: boolean;
  onNavigate: (
    target: Exclude<HomeTarget, 'home' | 'menu' | 'profile'>
  ) => void;
}

export function HomePage({
  city,
  page,
  groups = [],
  onNavigate,
  initialAuth,
  rememberAuth,
  ...props
}: HomePageProps) {
  const ref = useRef<CatalogHandle>(null);
  const [selected, setSelected] = useState(city);
  const [section, setSection] = useState<ProfileSection>();
  const mobile = useHomeMobileLayout();
  const session = useDemoSession(
    selected,
    initialAuth,
    rememberAuth ? storefrontSessionKey : undefined
  );
  const local = selected !== city ? cityCatalog(selected) : undefined;
  const visible = local?.groups ?? groups;
  const items = useMemo(
    () => visible.flatMap((group) => group.items ?? []),
    [visible]
  );
  function visit(target: ProfileSection | 'home') {
    setSection(target === 'home' ? undefined : target);
    window.scrollTo(0, 0);
  }
  function showMenu(id?: string) {
    const scroll = () =>
      id ? ref.current?.showCategory(id) : ref.current?.showMenu();
    if (!section) return scroll();
    visit('home');
    requestAnimationFrame(scroll);
  }
  return (
    <StoreLayout
      {...props}
      city={selected}
      onCityChange={setSelected}
      items={items}
      session={session}
      profileSection={section}
      onProfileNavigate={visit}
      catalogPage={!section}
      onCategory={showMenu}
      onNavigate={(target) => {
        if (target === 'home') visit('home');
        else if (target === 'profile') visit(mobile ? 'account' : 'zakazy');
        else if (target === 'menu') showMenu();
        else onNavigate(target);
      }}
    >
      {(actions) => (
        <HomeCatalog
          {...props}
          {...actions}
          groups={visible}
          banners={local?.banners ?? props.banners}
          catalogRef={ref}
          page={local?.page ?? page}
        />
      )}
    </StoreLayout>
  );
}
