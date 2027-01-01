import { useState } from 'react';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { ProfileView } from '@/storefront/widgets/profile/ui/ProfileView';
import { PromoList } from '@/storefront/widgets/profile/ui/PromoList';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import {
  type Address,
  type ProfileContentProps,
} from '@stories/entities/profile/model/demo';
import type { DemoSession } from '@stories/entities/profile/model/useDemoSession';
import { PersonalData } from '@stories/features/profile/ui/PersonalData';
import { Addresses } from '@stories/features/profile/ui/Addresses';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { Orders } from './Orders';
import { ProfileNotice } from '@/storefront/widgets/profile/ui/ProfileNotice';
import '@/storefront/widgets/profile/ui/ProfileContent.scss';

export function ProfileContent({
  section,
  city,
  onNavigate,
  onRepeatOrder,
  onSignOut,
  onApplyPromo,
  session,
  initialOrder,
  initialAddress,
  onlineMap,
}: ProfileContentProps & {
  session: DemoSession;
  initialOrder?: number;
  initialAddress?: Address;
  onlineMap?: boolean;
}) {
  const mobile = useMediaQuery('(max-width:' + BREAKPOINTS.compactMax + 'px)', {
    noSsr: true,
  });
  const {
    user,
    setUser,
    noHistory,
    addresses,
    setAddresses,
    orders,
    setOrders,
    activated,
    setActivated,
  } = session;
  const [promoResult, setPromoResult] = useState<boolean>();
  const { scenario } = session;
  if (!user) return null;
  const current =
    !mobile && (section === 'account' || section === 'address')
      ? 'profile'
      : section;
  return (
    <ProfileView
      current={current}
      mobile={mobile}
      user={user}
      initials={user.name.charAt(0).toUpperCase()}
      colors={{ login: '#f86f6f', item: 'rgba(248,111,111,.1)' }}
      onNavigate={onNavigate}
      ordersActive={orders.some((order) => order.status === 'active')}
      promosActive={!activated && !noHistory}
      onSignOut={() => {
        session.signOut();
        onSignOut();
      }}
    >
      {current === 'profile' && (
        <PersonalData mobile={mobile} user={user} onChange={setUser} />
      )}
      {(current === 'address' || (!mobile && current === 'profile')) && (
        <Addresses
          onlineMap={onlineMap}
          initialAddress={initialAddress}
          mobile={mobile}
          city={city}
          addresses={addresses}
          onChange={setAddresses}
          failure={
            scenario === 'address-verify'
              ? 'verify'
              : scenario === 'address-house'
                ? 'house'
                : scenario === 'address-save'
                  ? 'save'
                  : undefined
          }
          loadState={
            scenario === 'addresses-error'
              ? 'error'
              : scenario === 'addresses-loading'
                ? 'loading'
                : 'ready'
          }
        />
      )}
      {current === 'zakazy' && (
        <Orders
          key={city}
          initialOrder={initialOrder}
          mobile={mobile}
          scenario={scenario}
          orders={orders}
          onChange={setOrders}
          onRepeat={onRepeatOrder}
        />
      )}
      {current === 'promokody' && !noHistory && (
        <DemoPromos
          mobile={mobile}
          city={city}
          multiple={scenario === 'promos'}
          onApply={(code) => {
            const success = scenario !== 'promo-error' && onApplyPromo(code);
            setPromoResult(success);
            if (success) setActivated(true);
          }}
        />
      )}
      {promoResult !== undefined && (
        <ModalAlert
          success={promoResult}
          onClose={() => setPromoResult(undefined)}
          message={
            promoResult
              ? 'Промокод активирован'
              : 'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.'
          }
        />
      )}
      {session.noticePending && (
        <ProfileNotice closeNotice={session.dismissNotice} />
      )}
    </ProfileView>
  );
}

// Фикстуры соответствуют наборам из локальной корзины и снимку акций.
function DemoPromos({
  mobile,
  city,
  multiple,
  onApply,
}: {
  mobile: boolean;
  city: string;
  multiple: boolean;
  onApply: (code: string) => void;
}) {
  const samara = city === 'Самара';
  const promos = [
    {
      code: 'МАМБО',
      days: 7,
      title: 'Атлантида сет и Пепперони',
      text: 'Набор за ' + (samara ? '2 113' : '2 053') + ' ₽ по промокоду',
    },
    {
      code: 'ЖАКОМБО',
      days: 1,
      title: 'Три пиццы',
      text: 'Пепперони, Сырная и Ветчина и сыр по специальной цене при заказе единым набором',
    },
    {
      code: 'ВКУСНО',
      days: 3,
      title: 'Сет Морской и пицца Мясная',
      text: 'Набор для компании',
    },
  ];
  const items = promos.slice(0, multiple ? promos.length : 1).map((promo) => {
    const plural = new Intl.PluralRules('ru').select(promo.days);
    const term =
      promo.days +
      (plural === 'one' ? ' день' : plural === 'few' ? ' дня' : ' дней');
    return { ...promo, term };
  });
  return <PromoList items={items} mobile={mobile} onApply={onApply} />;
}
