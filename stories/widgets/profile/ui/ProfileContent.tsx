import { useState } from 'react';
import { Button, Grid, SwipeableDrawer, Typography, useMediaQuery } from '@mui/material';
import {
  AccountMobileAddress, AccountMobilePerson, AccountMobilePromo, AccountMobileHistory, ArrowLeftMobile,
} from '@/ui/Icons';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import {
  titles, type Address, type ProfileContentProps, type ProfileSection,
} from '@stories/entities/profile/model/demo';
import type { DemoSession } from '@stories/entities/profile/model/useDemoSession';
import { PersonalData } from '@stories/features/profile/ui/PersonalData';
import { Addresses } from '@stories/features/profile/ui/Addresses';
import { SiteButton } from '@stories/shared/ui/button/SiteButton';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { Orders } from './Orders';
import { ProfileNotice } from './ProfileNotice';
import './ProfileContent.scss';

const links = [
  ['address', 'Адреса доставки', AccountMobileAddress],
  ['profile', 'Личные данные', AccountMobilePerson],
  ['promokody', 'Промокоды и подарки', AccountMobilePromo],
  ['zakazy', 'История заказов', AccountMobileHistory],
] as const;
const sidebar = ['zakazy', 'profile', 'promokody'] as const;
const pages = { account: 'Account', profile: 'Profile', address: 'Address', zakazy: 'Zakazy', promokody: 'Promokody' };

// modules/profile/account/accountMobile.js и profileBreadcrumbs.jsx. Состояние общее для разделов кабинета.
export function ProfileContent({ section, city, onNavigate, onRepeatOrder, onSignOut, onApplyPromo, session,
  initialOrder, initialAddress, onlineMap }: ProfileContentProps & { session: DemoSession; initialOrder?: number; initialAddress?: Address; onlineMap?: boolean }) {
  const mobile = useMediaQuery('(max-width:' + BREAKPOINTS.compactMax + 'px)', { noSsr: true });
  const { user, setUser, noHistory, addresses, setAddresses, orders, setOrders, activated, setActivated } = session;
  const [logout, setLogout] = useState(false);
  const [promoResult, setPromoResult] = useState<boolean>();
  const { scenario } = session;
  if (!user) return null;
  const current = !mobile && (section === 'account' || section === 'address') ? 'profile' : section;
  const indicator = (target: ProfileSection) =>
    (target === 'zakazy' && orders.some(o => o.status === 'active')) ||
    (target === 'promokody' && !activated && !noHistory) ? <div className="count_promo_order" /> : null;
  const link = (target: ProfileSection) => ({
    href: '#' + target,
    onClick: (event: React.MouseEvent) => { event.preventDefault(); onNavigate(target); },
  });
  const exit = () => {
    setLogout(false);
    session.signOut();
    onSignOut();
  };
  const confirmation = <>
    <div className="loginHeader">Выйти из профиля</div>
    <div className="infoExit"><span>{user.name && user.name + ', '}Вы уверены, что хотите выйти из профиля? Мы не сможем идентифицировать ваши адреса для доставки, удобно подгружать банковские карты, использовать промокоды со скидками и показывать историю ваших заказов для быстрого повтора.</span></div>
    <SiteButton className="buttonModalClose" onClick={() => setLogout(false)}>Остаться</SiteButton>
    <SiteButton className="buttonModalExit" variant="secondary" onClick={exit}>Выйти</SiteButton>
  </>;
  const content = <>
    {current === 'account' && <>
      <div className="accountLogin accountMain" style={{ background: '#f86f6f' }}>{user.name.charAt(0).toUpperCase() || <AccountMobilePerson />}</div>
      <div className="accountName accountMain">{user.name}</div>
      <div className="accountPhone accountMain">{user.phone}</div>
      <div className="accountData accountMain">
        {links.map(([target, label, Icon]) => <a key={target} {...link(target)} style={{ background: 'rgba(248,111,111,.1)' }}>
          {indicator(target)}<span>{label}</span><Icon style={{ fill: '#f86f6f' }} />
        </a>)}
      </div>
      <Button variant="outlined" className="accountButton accountMain" onClick={() => setLogout(true)}><span>Выйти</span></Button>
    </>}
    {current === 'profile' && <PersonalData mobile={mobile} user={user} onChange={setUser} />}
    {(current === 'address' || (!mobile && current === 'profile')) &&
      <Addresses onlineMap={onlineMap} initialAddress={initialAddress} mobile={mobile} city={city} addresses={addresses} onChange={setAddresses}
        failure={scenario === 'address-verify' ? 'verify' : scenario === 'address-house' ? 'house' : scenario === 'address-save' ? 'save' : undefined}
        loadState={scenario === 'addresses-error' ? 'error' : scenario === 'addresses-loading' ? 'loading' : 'ready'} />}
    {current === 'profile' && !mobile && <Grid size={12} className="log_out">
      <a href="#home" onClick={event => { event.preventDefault(); exit(); }}>Выйти</a>
    </Grid>}
    {current === 'zakazy' && <Orders key={city} initialOrder={initialOrder} mobile={mobile} scenario={scenario} orders={orders} onChange={setOrders} onRepeat={onRepeatOrder} />}
    {current === 'promokody' && !noHistory &&
      <PromoList mobile={mobile} city={city} multiple={scenario === 'promos'} onApply={code => {
        const success = scenario !== 'promo-error' && onApplyPromo(code);
        setPromoResult(success);
        if (success) setActivated(true);
      }} />}
  </>;
  return <div className="profile-content">
    {mobile ? <div className={pages[current] + 'Mobile'}>
      {current !== 'account' && <div className={current + 'Login'}>
        <a {...link('account')} aria-label="Личный кабинет"><ArrowLeftMobile /></a>
        {current === 'zakazy' ? <div className="loginContainer"><span role="heading" aria-level={1}>{titles[current]}</span></div> :
          <span role="heading" aria-level={1}>{titles[current]}</span>}
      </div>}
      {content}
    </div> : <Grid container spacing={3} className="profilePagePCWrap" style={{ margin: 0, width: '100%' }}>
      <Grid className={pages[current] + ' mainContainer'}>
        <Grid size={12}><Typography variant="h5" component="h1">{titles[current]}</Typography></Grid>
        {content}
      </Grid>
      <Grid className="DocsBreadcrumbs profile" style={{ paddingBottom: 15 }}>
        <div><div><span>Личный кабинет</span></div>
          <ul>{sidebar.map(target => <li key={target}>
            <a {...link(target)} className={current === target ? 'active' : ''} aria-current={current === target ? 'page' : undefined}>
              {titles[target]}{indicator(target)}
            </a>
          </li>)}</ul>
        </div>
      </Grid>
    </Grid>}
    {mobile ? <SwipeableDrawer anchor="bottom" disableSwipeToOpen onOpen={() => {}} open={logout} onClose={() => setLogout(false)} id="AccountModal" className="profile-dialog"
      slotProps={{ paper: { role: 'dialog', 'aria-label': 'Выйти из профиля' } }}>
      <div className="ContainerAccountModal"><div className="Line" />{confirmation}</div>
    </SwipeableDrawer> : null}
    {promoResult !== undefined && <ModalAlert success={promoResult} onClose={() => setPromoResult(undefined)}
      message={promoResult ? 'Промокод активирован' : 'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.'} />}
    {session.noticePending && <ProfileNotice closeNotice={session.dismissNotice} />}
  </div>;
}


// Фикстуры соответствуют наборам из локальной корзины и снимку акций.
function PromoList({ mobile, city, multiple, onApply }: {
  mobile: boolean; city: string; multiple: boolean; onApply: (code: string) => void;
}) {
  const samara = city === 'Самара';
  const promos = [
    { code: 'МАМБО', days: 7, title: 'Атлантида сет и Пепперони', text: 'Набор за ' + (samara ? '2 113' : '2 053') + ' ₽ по промокоду' },
    { code: 'ЖАКОМБО', days: 1, title: 'Три пиццы', text: 'Пепперони, Сырная и Ветчина и сыр по специальной цене при заказе единым набором' },
    { code: 'ВКУСНО', days: 3, title: 'Сет Морской и пицца Мясная', text: 'Набор для компании' },
  ];
  const cards = promos.slice(0, multiple ? promos.length : 1).map(promo =>
    <PromoCard key={promo.code} {...promo} mobile={mobile} onApply={() => onApply(promo.code)} />);
  return mobile ? <div className="promoList promokodyMain">{cards}</div>
    : <Grid size={12} className="promo_list_active">{cards}</Grid>;
}

// modules/profile/promokody/promoCardPC.jsx и promoCardMobile.js
function PromoCard({ mobile, title, text, days, code, onApply }: {
  mobile: boolean; title: string; text: string; days: number; code: string; onApply: () => void;
}) {
  const color = 'rgba(233, 71, 35, 0.5)';
  const plural = new Intl.PluralRules('ru').select(days);
  const term = days + (plural === 'one' ? ' день' : plural === 'few' ? ' дня' : ' дней');
  return mobile ? <div className="promoCardMobile">
    <div className="promokodyName"><span>{title}</span><span>{text}</span><span style={{ background: color }} /></div>
    <span className="dates">Срок действия: {term}</span>
    <Button className="promokodyBTN" variant="contained" style={{ backgroundColor: color, border: 'none' }}
      onClick={onApply}><span style={{ color: 'rgba(0,0,0,.8)' }}>{code}</span></Button>
  </div> : <div className="promoCard">
    <div><Typography component="span" className="title">{title}</Typography><Typography component="span" className="text">{text}</Typography></div>
    <div>
      <Typography component="span" className="endText">До окончания срока осталось:</Typography>
      <Typography component="span" className="endDate">{term}</Typography>
      <button type="button" className="profile-button name" onClick={onApply}><Typography component="span">{code}</Typography></button>
    </div>
  </div>;
}
