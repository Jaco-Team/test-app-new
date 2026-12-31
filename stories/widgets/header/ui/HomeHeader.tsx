import { useId, useState, type ComponentType, type ReactNode } from 'react';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import useMediaQuery from '@mui/material/useMediaQuery';
import SiteLogo from '@/modules/header/navBar/HeaderLogo';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { List, ListItem, ListItemButton, SwipeableDrawer } from '@mui/material';
import { CityDialog } from '@stories/features/city/ui/CityDialog';
import { createAuthDemo, type AuthScenario } from '@stories/features/auth/model/authDemo';
import { customer } from '@stories/entities/profile/model/demo';
import { AuthDialog } from '@stories/features/auth/ui/auth-modal/AuthDialog';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import {
  AboutIconMobile,
  ArrowDownHeaderPC,
  BasketIconNew,
  BurgerIconMobile,
  BasketIconMobile,
  ProfileIconMobile,
  Sale,
  SvgLogo,
  MapContactsMobile,
  LocationIconMobile,
  JacoDocsIcon,
  LocationHeaderIcon,
  MenuIconMobile,
  ProfileIconNew,
} from '@/ui/Icons.js';
import headerData from '@stories/fixtures/header.togliatti.json';
import './HomeHeader.scss';

export type HomeTarget = 'home' | 'menu' | 'promotions' | 'about' | 'contacts' | 'docs' | 'profile';

export type HeaderSection = 'menu' | 'promotions' | 'contacts' | 'docs' | 'profile' | 'cart';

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

const HeaderLogo: ComponentType<{ city: string; activePage: 'home'; mobile: boolean }> = SiteLogo;
type Overlay = 'menu' | 'city' | 'cities' | 'auth' | null;

const documents = [
  ['Реквизиты', 'company-details'],
  ['Публичная оферта', 'publichnaya-oferta'],
  ['Политика', 'politika-konfidencialnosti'],
  ['Правила оплаты', 'instpayorders'],
];

function DocumentsMenu({ city, onNavigate, onDocument, activeSection }: Pick<HomeHeaderProps, 'activeSection' | 'city' | 'onNavigate' | 'onDocument'>) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const close = () => setAnchor(null);
  const base = city === 'Самара' ? 'https://jacofood.ru/samara' : 'https://jacofood.ru/togliatti';
  return (
    <>
      <button type="button" className={activeSection === 'docs' ? 'burgerHeaderPC active' : 'burgerHeaderPC'}
        aria-current={activeSection === 'docs' ? 'page' : undefined} aria-label="Документы" aria-haspopup="menu"
        aria-expanded={Boolean(anchor)} onClick={(event) => setAnchor(event.currentTarget)}>
        <JacoDocsIcon className="burger_svg" aria-hidden="true" />
      </button>
      <Menu
        className="chooseHeaderCat" disablePortal open={Boolean(anchor)} anchorEl={anchor} onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ list: { 'aria-label': 'Документы' } }}
      >
        <MenuItem onClick={() => { close(); onNavigate('about'); }}>О компании</MenuItem>
        {documents.map(([label, slug]) => (
          <MenuItem key={slug} component="a" href={`${base}/${slug}`} target="_blank" rel="noopener noreferrer" onClick={(event) => {
            close();
            if (onDocument) { event.preventDefault(); onDocument(slug); }
          }}>
            {label}
          </MenuItem>
        ))}
        <MenuItem component="a" href={allergensUrl}
          target="_blank" rel="noopener noreferrer" onClick={close}>Пищевая ценность</MenuItem>
      </Menu>
    </>
  );
}

function CategoryButton({
  group,
  select,
}: {
  group: (typeof headerData.main_cat)[number];
  select: (id: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const id = useId();
  const expandable = group.cats.length > 0;
  return (
    <>
      <button
        type="button"
        className={anchor ? 'headerCat activeCat' : 'headerCat'}
        aria-haspopup={expandable ? 'menu' : undefined}
        aria-controls={anchor ? id : undefined}
        aria-expanded={expandable ? Boolean(anchor) : undefined}
        onClick={(event) => expandable ? setAnchor(event.currentTarget) : select(group.id)}
      >
        <span>{group.name}{expandable && <ArrowDownHeaderPC aria-hidden="true" />}</span>
      </button>
      {expandable && (
        <Menu
          className="chooseHeaderCat"
          container={anchor?.closest('header')}
          disableScrollLock
          open={Boolean(anchor)}
          anchorEl={anchor}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          transformOrigin={{ vertical: 'top', horizontal: 'center' }}
          onClose={() => setAnchor(null)}
          slotProps={{ list: { id, 'aria-label': group.name } }}
        >
          {group.cats.map((item) => (
            <MenuItem
              key={item.id}
              onClick={() => {
                setAnchor(null);
                select(item.id);
              }}
            >
              {item.name}
            </MenuItem>
          ))}
        </Menu>
      )}
    </>
  );
}

export function ProfileTrigger({ signedIn, name, hasUpdates, active, authOpen, onClick }: {
  signedIn: boolean; name: string; hasUpdates?: boolean; active?: boolean; authOpen?: boolean; onClick: () => void;
}) {
  const initial = name.trim().charAt(0).toUpperCase();
  return <button type="button"
    className={['profileHeaderPC', active && 'active', authOpen && 'profileHeaderPC--authOpen',
      !signedIn && 'profileHeaderPC--guest'].filter(Boolean).join(' ')}
    aria-current={active ? 'page' : undefined}
    aria-label={signedIn ? 'История заказов' : 'Войти в аккаунт'}
    aria-haspopup={signedIn ? undefined : 'dialog'} onClick={onClick}>
    {signedIn ? <span className="accountLogin accountMain">
      {hasUpdates && <span className="count_promo_order" />}
      {initial ? <span>{initial}</span> : <ProfileIconNew className="profile_svg" aria-hidden="true" />}
    </span> : <ProfileIconNew className="profile_svg" aria-hidden="true" />}
  </button>;
}

// Навигация из modules/header/navBar/navBarPC.js и navBarMobile.js.
// Вместо хранилищ приложения и метрики используются переданные действия.
export function HomeHeader({
  city, activeSection = 'menu', basketOpen, onCityClose,
  onCityChange,
  cartTotal,
  cartCount,
  onCartOpen,
  onNavigate,
  onCategory,
  snowfall, winter = true,
  showCityConfirmation = false, onDocument, authenticated, onSignIn,
  profileName = customer.name, profileActive, hasUpdates, authOpen, onAuthOpenChange, authScenario,
}: HomeHeaderProps) {
  const [overlay, setOverlay] = useState<Overlay>(showCityConfirmation ? 'city' : null);
  const [localAuth, setSignedIn] = useState(false);
  const [auth] = useState(createAuthDemo);
  const signedIn = authenticated ?? localAuth;
  const showAuth = authOpen ?? overlay === 'auth';
  const initial = profileName.trim().charAt(0).toUpperCase();
  const indicator = hasUpdates && <span className="count_promo_order" />;
  const current = profileActive ? 'profile' : activeSection;
  const section = (name: HeaderSection) => ({
    selected: current === name,
    'aria-current': current === name ? 'page' as const : undefined,
  });
  const menuOpen = overlay === 'menu';
  const close = () => setOverlay(null);
  const navigate = (target: HomeTarget) => { close(); onNavigate(target); };
  function toggleAuth(open: boolean) {
    setOverlay(open && !onAuthOpenChange ? 'auth' : null);
    onAuthOpenChange?.(open);
  }
  const profile = () => signedIn ? navigate('profile') : toggleAuth(true);
  const drawerId = useId();
  const total = `${cartTotal.toLocaleString('ru-RU')} ₽`;
  const hasItems = cartCount > 0;
  const scrolled = useScrollTrigger({ threshold: 0, disableHysteresis: true });

  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const logo = (
    <span className="home-header__logo">
      {/* У HeaderLogo свой ScrollLink. Соседняя кнопка возвращает к началу конкретной истории. */}
      <span inert>
        {winter ? <HeaderLogo city={city === 'Самара' ? 'samara' : 'togliatti'} activePage="home" mobile={mobile} />
          : <a className={mobile ? undefined : 'logoHeaderPC'}><SvgLogo /></a>}
      </span>
      <button type="button" aria-label="Жако — на главную" onClick={() => onNavigate('home')} />
    </span>
  );
  const basket = (
    <button
      type="button"
      className={'basketCat ' + (hasItems ? 'max' : 'min') + (basketOpen ? ' active' : '')}
      aria-expanded={!!basketOpen}
      aria-label={hasItems ? `Корзина, количество ${cartCount}, сумма ${total}` : 'Корзина пуста'}
      onClick={onCartOpen}
    >
      <BasketIconNew aria-hidden="true" className={hasItems ? 'min' : 'max'} />
      {hasItems && <span>{total}</span>}
    </button>
  );

  return (
    <header className="home-header" data-scrolled={scrolled}>
      <div className={mobile ? 'headerMobile' : 'headerNew'}>
        {snowfall && <span className="home-header__snow">{snowfall}</span>}
        {mobile ? (
          <div>
            {logo}
            <button
              type="button"
              aria-label="Открыть меню"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? drawerId : undefined}
              onClick={() => setOverlay('menu')}
            >
              <BurgerIconMobile aria-hidden="true" className={menuOpen ? 'BurgerActive' : undefined} />
            </button>
          </div>
        ) : (
          <div>
            <nav aria-label="Основное меню">
              {logo}
              {headerData.main_cat.map((group) => (
                <CategoryButton key={group.id} group={group} select={onCategory ?? (() => onNavigate('menu'))} />
              ))}
              <button type="button" className={current === 'promotions' ? 'headerCat link activeCat' : 'headerCat link'}
                aria-current={section('promotions')['aria-current']} onClick={() => onNavigate('promotions')}>
                <span>Акции</span>
              </button>
            </nav>
            <div>
              <button type="button" className={overlay === 'city' ? 'chooseCity chooseCity--open' : 'chooseCity'}
                aria-expanded={overlay === 'city'} onClick={() => setOverlay('city')}
                aria-label={`Выбрать город, сейчас ${city}`} aria-haspopup="dialog">{city}</button>
              <button type="button" className={current === 'contacts' ? 'mapHeaderPC active' : 'mapHeaderPC'}
                aria-current={section('contacts')['aria-current']} aria-label="Контакты" onClick={() => onNavigate('contacts')}>
                <LocationHeaderIcon className="map_svg" aria-hidden="true" />
              </button>
              <DocumentsMenu activeSection={current} onDocument={onDocument} city={city} onNavigate={onNavigate} />
              <ProfileTrigger signedIn={signedIn} name={profileName} hasUpdates={hasUpdates}
                active={current === 'profile'} authOpen={showAuth} onClick={profile} />
              {basket}
            </div>
          </div>
        )}
      </div>
      {mobile && menuOpen && (
        <SwipeableDrawer
          id="headerMenuCat" className="home-mobile-menu" anchor="top" open disableSwipeToOpen
          onClose={close} onOpen={() => setOverlay('menu')}
          slotProps={{ paper: { id: drawerId, 'aria-label': 'Меню сайта' } }}
        >
          <List className="LinkList" aria-label="Основное меню">
            <ListItem><ListItemButton {...section('menu')} onClick={() => navigate('menu')}>
              <MenuIconMobile aria-hidden="true" /><span>Меню</span>
            </ListItemButton></ListItem>
            <ListItem><ListItemButton {...section('promotions')} onClick={() => navigate('promotions')}>
              <Sale aria-hidden="true" /><span>Акции</span>
            </ListItemButton></ListItem>
            <ListItem><ListItemButton aria-label={`Выбрать город, сейчас ${city}`} onClick={() => setOverlay('cities')}>
              <MapContactsMobile className="otherSVG" aria-hidden="true" /><span>{city}</span>
            </ListItemButton></ListItem>
            <ListItem><ListItemButton {...section('contacts')} onClick={() => navigate('contacts')}>
              <LocationIconMobile className="otherSVG" aria-hidden="true" /><span>Адреса</span>
            </ListItemButton></ListItem>
            <ListItem><ListItemButton {...section('docs')} onClick={() => navigate('docs')}>
              <AboutIconMobile aria-hidden="true" /><span>Жако</span>
            </ListItemButton></ListItem>
            <ListItem><ListItemButton {...section('profile')} onClick={profile}>
              <ProfileIconMobile aria-hidden="true" /><span>Аккаунт</span>
              {signedIn && <span className="profile" aria-hidden="true">{initial || <ProfileIconMobile />}{indicator}</span>}
            </ListItemButton></ListItem>
            <ListItem><ListItemButton {...section('cart')} onClick={() => { close(); onCartOpen(); }}>
              <BasketIconMobile aria-hidden="true" /><span>Корзина</span>
              {hasItems && <span className="count">{cartCount}</span>}
            </ListItemButton></ListItem>
          </List>
          <button type="button" className="Line" aria-label="Закрыть меню" onClick={close} />
        </SwipeableDrawer>
      )}
      {(overlay === 'city' || overlay === 'cities') && (
        <CityDialog city={city} onCityChange={onCityChange} onClose={() => { close(); onCityClose?.(); }} startWithList={overlay === 'cities'} />
      )}
      {showAuth && (
        <AuthDialog city={city} auth={auth} scenario={authScenario} onClose={() => toggleAuth(false)}
          onDocument={onDocument && (target => { toggleAuth(false); onDocument(target); })}
          onAuthenticated={phone => {
            if (authenticated === undefined) setSignedIn(true);
            onSignIn?.(phone, auth.isRegistered(phone));
          }}
          onComplete={() => toggleAuth(false)} />
      )}
    </header>
  );
}
