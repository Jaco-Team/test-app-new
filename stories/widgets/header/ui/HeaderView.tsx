import { useId, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import {
  List,
  ListItem,
  ListItemButton,
  Menu,
  MenuItem,
  SwipeableDrawer,
  useScrollTrigger,
} from '@/site/shared/ui/PageMaterial';
import {
  AboutIconMobile,
  ArrowDownHeaderPC,
  BasketIconMobile,
  BasketIconNew,
  BurgerIconMobile,
  JacoDocsIcon,
  LocationHeaderIcon,
  LocationIconMobile,
  MapContactsMobile,
  MenuIconMobile,
  ProfileIconMobile,
  ProfileIconNew,
  Sale,
} from '@/site/shared/ui/Icons';

export type HomeTarget =
  'home' | 'menu' | 'promotions' | 'about' | 'contacts' | 'docs' | 'profile';
export type HeaderSection =
  'menu' | 'promotions' | 'contacts' | 'docs' | 'profile' | 'cart';

export interface HeaderCategory {
  id: string | number;
  name: string;
  link?: string;
  cats?: HeaderCategory[];
}

interface CategoryNavigation {
  city: string;
  ready: boolean;
  href: (item: HeaderCategory) => string;
}

interface HeaderProps {
  mobile: boolean;
  fixed?: boolean;
  logo: ReactNode;
  snowfall?: ReactNode;
  activeSection?: HeaderSection;
  links?: Partial<Record<HeaderSection | 'about', string>>;
  categories: HeaderCategory[];
  categoryNavigation?: CategoryNavigation;
  onCategory: (event: MouseEvent<HTMLElement>, item: HeaderCategory) => void;
  onCategoryDismiss?: () => void;
  onNavigate: (target: HomeTarget) => void;
  documentsBase: string;
  allergensUrl?: string;
  onDocument?: (
    slug: string,
    label: string,
    event: MouseEvent<HTMLElement>
  ) => void;
  city: string;
  cityOpen?: boolean;
  onCityOpen: () => void;
  signedIn: boolean;
  profileName: string;
  profileColor?: string;
  hasUpdates?: boolean;
  authOpen?: boolean;
  onProfile: () => void;
  basketOpen?: boolean;
  cartTotal: number;
  cartCount: number;
  onCartOpen: () => void;
  onBarClick?: () => void;
}

const documents = [
  ['Реквизиты', 'company-details'],
  ['Публичная оферта', 'publichnaya-oferta'],
  ['Политика', 'politika-konfidencialnosti'],
  ['Правила оплаты', 'instpayorders'],
];

function DocumentsMenu({
  activeSection,
  links,
  documentsBase,
  allergensUrl,
  onDocument,
  onNavigate,
}: HeaderProps) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const close = () => setAnchor(null);
  const active = activeSection === 'docs';
  function about() {
    close();
    onNavigate('about');
  }
  return (
    <>
      <button
        type="button"
        className={active ? 'burgerHeaderPC active' : 'burgerHeaderPC'}
        aria-current={active ? 'page' : undefined}
        aria-label="Документы"
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <JacoDocsIcon className="burger_svg" aria-hidden="true" />
      </button>
      <Menu
        className="chooseHeaderCat"
        disablePortal
        container={anchor?.parentElement}
        disableScrollLock
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ list: { 'aria-label': 'Документы' } }}
      >
        {links?.about ? (
          <MenuItem component={Link} href={links.about} onClick={about}>
            О компании
          </MenuItem>
        ) : (
          <MenuItem onClick={about}>О компании</MenuItem>
        )}
        {documents.map(([label, slug]) => (
          <MenuItem
            key={slug}
            component={Link}
            href={`${documentsBase}/${slug}`}
            target={links ? undefined : '_blank'}
            rel={links ? undefined : 'noopener noreferrer'}
            onClick={(event) => {
              close();
              onDocument?.(slug, label, event);
            }}
          >
            {label}
          </MenuItem>
        ))}
        {allergensUrl && (
          <MenuItem
            component="a"
            href={allergensUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              close();
              onDocument?.('', 'Пищевая ценность', event);
            }}
          >
            Пищевая ценность
          </MenuItem>
        )}
      </Menu>
    </>
  );
}

// На сайте ссылки на все категории нужны уже в серверном HTML, до загрузки React.
function categoryLink(item: HeaderCategory, navigation: CategoryNavigation) {
  return {
    href: navigation.href(item),
    'data-home-category': navigation.city,
    'data-category-target': `cat${item.id}`,
    'data-category-ready': navigation.ready ? 'true' : undefined,
  };
}

function CategoryButton({
  group,
  categoryNavigation,
  onCategory,
  onCategoryDismiss,
}: {
  group: HeaderCategory;
} & Pick<
  HeaderProps,
  'categoryNavigation' | 'onCategory' | 'onCategoryDismiss'
>) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const id = useId();
  if (!Array.isArray(group.cats) || !group.cats.length) {
    return categoryNavigation ? (
      <Link
        className="headerCat"
        {...categoryLink(group, categoryNavigation)}
        onClick={(event) => onCategory(event, group)}
      >
        <span id={`link_${group.id}`}>{group.name}</span>
      </Link>
    ) : (
      <button
        type="button"
        className="headerCat"
        onClick={(event) => onCategory(event, group)}
      >
        <span>{group.name}</span>
      </button>
    );
  }
  function select(event: MouseEvent<HTMLElement>, item: HeaderCategory) {
    setAnchor(null);
    onCategory(event, item);
  }
  return (
    <>
      <button
        type="button"
        className={anchor ? 'headerCat activeCat' : 'headerCat'}
        aria-haspopup="menu"
        aria-controls={anchor ? id : undefined}
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <span>
          {group.name}
          <ArrowDownHeaderPC aria-hidden="true" />
        </span>
      </button>
      <Menu
        className="chooseHeaderCat"
        disablePortal
        container={anchor?.parentElement}
        keepMounted={Boolean(categoryNavigation)}
        disableScrollLock
        open={Boolean(anchor)}
        anchorEl={anchor}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        onClose={() => {
          setAnchor(null);
          onCategoryDismiss?.();
        }}
        slotProps={{ list: { id, 'aria-label': group.name } }}
      >
        {group.cats.map((item) =>
          categoryNavigation ? (
            <MenuItem
              key={item.id}
              component={Link}
              {...categoryLink(item, categoryNavigation)}
              onClick={(event) => select(event, item)}
            >
              <span id={`link_${item.id}`}>{item.name}</span>
            </MenuItem>
          ) : (
            <MenuItem key={item.id} onClick={(event) => select(event, item)}>
              {item.name}
            </MenuItem>
          )
        )}
      </Menu>
    </>
  );
}

function HeaderAction({
  href,
  label,
  active,
  className,
  onClick,
  children,
  dialog,
}: {
  href?: string;
  label?: string;
  active?: boolean;
  className: string;
  onClick: () => void;
  children: ReactNode;
  dialog?: boolean;
}) {
  const props = {
    className,
    'aria-label': label,
    'aria-current': active ? ('page' as const) : undefined,
    onClick,
  };
  return href ? (
    <Link {...props} href={href}>
      {children}
    </Link>
  ) : (
    <button
      {...props}
      type="button"
      aria-haspopup={dialog ? 'dialog' : undefined}
    >
      {children}
    </button>
  );
}

export function ProfileTrigger({
  signedIn,
  name,
  color,
  hasUpdates,
  active,
  authOpen,
  onClick,
  href,
}: {
  signedIn: boolean;
  name: string;
  color?: string;
  hasUpdates?: boolean;
  active?: boolean;
  authOpen?: boolean;
  onClick: () => void;
  href?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <HeaderAction
      href={signedIn ? href : undefined}
      className={[
        'profileHeaderPC',
        active && 'active',
        authOpen && 'profileHeaderPC--authOpen',
        !signedIn && 'profileHeaderPC--guest',
      ]
        .filter(Boolean)
        .join(' ')}
      active={active}
      label={signedIn ? 'История заказов' : 'Войти в аккаунт'}
      dialog={!signedIn}
      onClick={onClick}
    >
      {signedIn ? (
        <span
          className="accountLogin accountMain"
          style={{ backgroundColor: color }}
        >
          {hasUpdates && <span className="count_promo_order" />}
          {initial ? (
            <span>{initial}</span>
          ) : (
            <ProfileIconNew className="profile_svg" aria-hidden="true" />
          )}
        </span>
      ) : (
        <ProfileIconNew className="profile_svg" aria-hidden="true" />
      )}
    </HeaderAction>
  );
}

function DesktopNavigation(props: HeaderProps) {
  const {
    activeSection,
    city,
    cityOpen,
    onCityOpen,
    signedIn,
    profileName,
    profileColor,
    authOpen,
    hasUpdates,
    onProfile,
    cartTotal,
    cartCount,
    basketOpen,
    onCartOpen,
    onNavigate,
    links,
  } = props;
  const total = `${cartTotal.toLocaleString('ru-RU')} ₽`;
  const hasItems = cartCount > 0;
  return (
    <div>
      <nav aria-label="Основное меню">
        {props.logo}
        {props.categories.map((group) => (
          <CategoryButton
            key={group.id}
            group={group}
            categoryNavigation={props.categoryNavigation}
            onCategory={props.onCategory}
            onCategoryDismiss={props.onCategoryDismiss}
          />
        ))}
        <HeaderAction
          href={links?.promotions}
          active={activeSection === 'promotions'}
          className={
            activeSection === 'promotions'
              ? 'headerCat link activeCat'
              : 'headerCat link'
          }
          onClick={() => onNavigate('promotions')}
        >
          <span>Акции</span>
        </HeaderAction>
      </nav>
      <div>
        <button
          type="button"
          className={cityOpen ? 'chooseCity chooseCity--open' : 'chooseCity'}
          aria-expanded={!!cityOpen}
          onClick={onCityOpen}
          aria-label={`Выбрать город, сейчас ${city}`}
          aria-haspopup="dialog"
        >
          {city}
        </button>
        <HeaderAction
          href={links?.contacts}
          active={activeSection === 'contacts'}
          className={
            activeSection === 'contacts' ? 'mapHeaderPC active' : 'mapHeaderPC'
          }
          label="Контакты"
          onClick={() => onNavigate('contacts')}
        >
          <LocationHeaderIcon className="map_svg" aria-hidden="true" />
        </HeaderAction>
        <DocumentsMenu {...props} />
        <ProfileTrigger
          signedIn={signedIn}
          name={profileName}
          color={profileColor}
          hasUpdates={hasUpdates}
          active={activeSection === 'profile'}
          authOpen={authOpen}
          onClick={onProfile}
          href={links?.profile}
        />
        <button
          type="button"
          className={
            'basketCat ' +
            (hasItems ? 'max' : 'min') +
            (basketOpen ? ' active' : '')
          }
          aria-expanded={!!basketOpen}
          aria-label={
            hasItems
              ? `Корзина, количество ${cartCount}, сумма ${total}`
              : 'Корзина пуста'
          }
          onClick={onCartOpen}
        >
          <BasketIconNew
            aria-hidden="true"
            className={hasItems ? 'min' : 'max'}
          />
          {hasItems && <span>{total}</span>}
        </button>
      </div>
    </div>
  );
}

function MobileNavigation({
  logo,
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
}: HeaderProps) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const close = () => setOpen(false);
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
    <div>
      {logo}
      <button
        type="button"
        aria-label="Открыть меню"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? drawerId : undefined}
        onClick={() => setOpen(!open)}
      >
        <BurgerIconMobile
          aria-hidden="true"
          className={open ? 'BurgerActive' : undefined}
        />
      </button>
      {open && (
        <SwipeableDrawer
          id="headerMenuCat"
          className="home-mobile-menu"
          anchor="top"
          open
          disableSwipeToOpen
          onClose={close}
          onOpen={() => setOpen(true)}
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
                  section === 'city'
                    ? `Выбрать город, сейчас ${city}`
                    : undefined,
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
      )}
    </div>
  );
}

export function HeaderView(props: HeaderProps) {
  const scrolled = useScrollTrigger({ threshold: 0, disableHysteresis: true });
  return (
    <header
      className={props.fixed ? 'home-header home-header--fixed' : 'home-header'}
      data-scrolled={scrolled}
    >
      <div
        className={props.mobile ? 'headerMobile' : 'headerNew'}
        id={props.fixed && !props.mobile ? 'headerNew' : undefined}
        onClick={props.onBarClick}
      >
        {props.snowfall && (
          <span className="home-header__snow">{props.snowfall}</span>
        )}
        {props.mobile ? (
          <MobileNavigation {...props} />
        ) : (
          <DesktopNavigation {...props} />
        )}
      </div>
    </header>
  );
}
