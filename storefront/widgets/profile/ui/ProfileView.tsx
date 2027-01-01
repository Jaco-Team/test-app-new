import { useState, type ElementType, type ReactNode } from 'react';
import {
  Button,
  Grid,
  SwipeableDrawer,
  Typography,
} from '@/storefront/shared/ui/PageMaterial';
import { ArrowLeftMobile } from '@/storefront/shared/ui/icons/navigation';
import {
  AccountMobileAddress,
  AccountMobilePerson,
  AccountMobilePromo,
  AccountMobileHistory,
} from '@/storefront/shared/ui/icons/profile';
import {
  titles,
  type ProfileSection,
} from '@/storefront/entities/profile/model/profile';
import { SiteButton } from '@/storefront/shared/ui/button/SiteButton';

const links = [
  ['address', 'Адреса доставки', AccountMobileAddress],
  ['profile', 'Личные данные', AccountMobilePerson],
  ['promokody', 'Промокоды и подарки', AccountMobilePromo],
  ['zakazy', 'История заказов', AccountMobileHistory],
] as const;
const sidebar = ['zakazy', 'profile', 'promokody'] as const;
const pages = {
  account: 'Account',
  profile: 'Profile',
  address: 'Address',
  zakazy: 'Zakazy',
  promokody: 'Promokody',
};

type ProfileViewProps = {
  current: ProfileSection;
  mobile: boolean;
  children: ReactNode;
  user: { name: string; phone: string };
  initials: string;
  colors: { login: string; item: string };
  ordersActive: boolean;
  promosActive: boolean;
  Link?: ElementType;
  baseUrl?: string;
  onNavigate?: (target: ProfileSection) => void;
  onSignOut: () => void;
};

export function ProfileView({
  current,
  mobile,
  children,
  user,
  initials,
  colors,
  ordersActive,
  promosActive,
  Link = 'a',
  baseUrl = '#',
  onNavigate,
  onSignOut,
}: ProfileViewProps) {
  const [logout, setLogout] = useState(false);
  const indicator = (target: ProfileSection) =>
    (target === 'zakazy' && ordersActive) ||
    (target === 'promokody' && promosActive) ? (
      <div className="count_promo_order" />
    ) : null;
  const link = (target: ProfileSection) => ({
    href: baseUrl + target,
    onClick:
      onNavigate &&
      ((event: React.MouseEvent) => {
        event.preventDefault();
        onNavigate(target);
      }),
  });
  const exit = () => {
    setLogout(false);
    onSignOut();
  };
  const confirmation = (
    <>
      <div className="loginHeader">Выйти из профиля</div>
      <div className="infoExit">
        <span>
          {user.name && user.name + ', '}Вы уверены, что хотите выйти из
          профиля? Мы не сможем идентифицировать ваши адреса для доставки,
          удобно подгружать банковские карты, использовать промокоды со скидками
          и показывать историю ваших заказов для быстрого повтора.
        </span>
      </div>
      <SiteButton className="buttonModalClose" onClick={() => setLogout(false)}>
        Остаться
      </SiteButton>
      <SiteButton
        className="buttonModalExit"
        variant="secondary"
        onClick={exit}
      >
        Выйти
      </SiteButton>
    </>
  );
  const content = (
    <>
      {current === 'account' && (
        <>
          <div
            className="accountLogin accountMain"
            style={{ background: colors.login }}
          >
            {initials || <AccountMobilePerson />}
          </div>
          <div className="accountName accountMain">{user.name}</div>
          <div className="accountPhone accountMain">{user.phone}</div>
          <div className="accountData accountMain">
            {links.map(([target, label, Icon]) => (
              <Link
                key={target}
                {...link(target)}
                style={{ background: colors.item }}
              >
                {indicator(target)}
                <span>{label}</span>
                <Icon style={{ fill: colors.login }} />
              </Link>
            ))}
          </div>
          <Button
            variant="outlined"
            className="accountButton accountMain"
            onClick={() => setLogout(true)}
          >
            <span>Выйти</span>
          </Button>
        </>
      )}
      {children}
      {current === 'profile' && !mobile && (
        <Grid size={12} className="log_out">
          <a
            href={baseUrl}
            onClick={(event) => {
              event.preventDefault();
              exit();
            }}
          >
            Выйти
          </a>
        </Grid>
      )}
    </>
  );
  return (
    <div className="profile-content">
      {mobile ? (
        <div className={pages[current] + 'Mobile'}>
          {current !== 'account' && (
            <div className={current + 'Login'}>
              <Link {...link('account')} aria-label="Личный кабинет">
                <ArrowLeftMobile />
              </Link>
              {current === 'zakazy' ? (
                <div className="loginContainer">
                  <span role="heading" aria-level={1}>
                    {titles[current]}
                  </span>
                </div>
              ) : (
                <span role="heading" aria-level={1}>
                  {titles[current]}
                </span>
              )}
            </div>
          )}
          {content}
        </div>
      ) : (
        <Grid
          container
          spacing={3}
          className="profilePagePCWrap"
          style={{ margin: 0, width: '100%' }}
        >
          <Grid className={pages[current] + ' mainContainer'}>
            <Grid size={12}>
              <Typography variant="h5" component="h1">
                {titles[current]}
              </Typography>
            </Grid>
            {content}
          </Grid>
          <Grid
            className="DocsBreadcrumbs profile"
            style={{ paddingBottom: 15 }}
          >
            <div>
              <div>
                <span>Личный кабинет</span>
              </div>
              <ul>
                {sidebar.map((target) => (
                  <li key={target}>
                    <Link
                      {...link(target)}
                      className={current === target ? 'active' : ''}
                      aria-current={current === target ? 'page' : undefined}
                    >
                      {titles[target]}
                      {indicator(target)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Grid>
        </Grid>
      )}
      {mobile ? (
        <SwipeableDrawer
          anchor="bottom"
          disableSwipeToOpen
          onOpen={() => {}}
          open={logout}
          onClose={() => setLogout(false)}
          id="AccountModal"
          className="profile-dialog"
          slotProps={{
            paper: { role: 'dialog', 'aria-label': 'Выйти из профиля' },
          }}
        >
          <div className="ContainerAccountModal">
            <div className="Line" />
            {confirmation}
          </div>
        </SwipeableDrawer>
      ) : null}
    </div>
  );
}
