import Link from 'next/link';
import {
  List,
  ListItem,
  ListItemButton,
  SwipeableDrawer,
} from '@/storefront/shared/ui/PageMaterial';
import {
  AboutIconMobile,
  BasketIconMobile,
  LocationIconMobile,
  MapContactsMobile,
  MenuIconMobile,
  ProfileIconMobile,
  Sale,
} from '@/storefront/shared/ui/icons/mobileMenu';
import type { HeaderProps, HeaderSection } from './HeaderView';

export default function MobileMenu({
  drawerId,
  close,
  links,
  city,
  activeSection,
  onNavigate,
  onCityOpen,
  onProfile,
  onCartOpen,
  signedIn,
  profileName,
  profileColor,
  hasUpdates,
  cartCount,
}: Pick<
  HeaderProps,
  | 'links'
  | 'city'
  | 'activeSection'
  | 'onNavigate'
  | 'onCityOpen'
  | 'onProfile'
  | 'onCartOpen'
  | 'signedIn'
  | 'profileName'
  | 'profileColor'
  | 'hasUpdates'
  | 'cartCount'
> & { drawerId: string; close: () => void }) {
  const initial = profileName.trim().charAt(0).toUpperCase();
  const items = [
    {
      section: 'menu',
      label: 'Меню',
      icon: <MenuIconMobile aria-hidden="true" />,
    },
    {
      section: 'promotions',
      label: 'Акции',
      icon: <Sale aria-hidden="true" />,
    },
    {
      section: 'city',
      label: city,
      icon: <MapContactsMobile className="otherSVG" aria-hidden="true" />,
    },
    {
      section: 'contacts',
      label: 'Адреса',
      icon: <LocationIconMobile className="otherSVG" aria-hidden="true" />,
    },
    {
      section: 'docs',
      label: 'Жако',
      icon: <AboutIconMobile aria-hidden="true" />,
    },
    {
      section: 'profile',
      label: 'Аккаунт',
      icon: <ProfileIconMobile aria-hidden="true" />,
    },
    {
      section: 'cart',
      label: 'Корзина',
      icon: <BasketIconMobile aria-hidden="true" />,
    },
  ] as const;
  function select(section: HeaderSection | 'city') {
    close();
    if (section === 'city') onCityOpen();
    else if (section === 'profile') onProfile();
    else if (section === 'cart') onCartOpen();
    else onNavigate(section);
  }
  return (
    <SwipeableDrawer
      id="headerMenuCat"
      className="home-mobile-menu"
      anchor="top"
      open
      disableSwipeToOpen
      onClose={close}
      onOpen={() => {}}
      slotProps={{ paper: { id: drawerId, 'aria-label': 'Меню сайта' } }}
    >
      <List className="LinkList" aria-label="Основное меню">
        {items.map(({ section, label, icon }) => {
          const href =
            section === 'city' || (section === 'profile' && !signedIn)
              ? undefined
              : links?.[section];
          const active = activeSection === section;
          const action = {
            selected: active,
            'aria-current': active ? ('page' as const) : undefined,
            'aria-label':
              section === 'city' ? `Выбрать город, сейчас ${city}` : undefined,
            onClick: () => select(section),
          };
          const content = (
            <>
              {icon}
              <span>{label}</span>
              {section === 'profile' && signedIn && (
                <span
                  className="profile"
                  style={{ backgroundColor: profileColor }}
                  aria-hidden="true"
                >
                  {initial || <ProfileIconMobile />}
                  {hasUpdates && <span className="count_promo_order" />}
                </span>
              )}
              {section === 'cart' && cartCount > 0 && (
                <span className="count">{cartCount}</span>
              )}
            </>
          );
          return (
            <ListItem key={section}>
              {href ? (
                <ListItemButton {...action} component={Link} href={href}>
                  {content}
                </ListItemButton>
              ) : (
                <ListItemButton {...action}>{content}</ListItemButton>
              )}
            </ListItem>
          );
        })}
      </List>
      <button
        type="button"
        className="Line"
        aria-label="Закрыть меню"
        onClick={close}
      />
    </SwipeableDrawer>
  );
}
