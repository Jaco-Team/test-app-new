import useMediaQuery from '@mui/material/useMediaQuery';
import { BlockingLoader } from '@stories/shared/ui/blocking-loader/BlockingLoader';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import type { DemoSession } from '@stories/entities/profile/model/useDemoSession';
import type {
  ProfileContentProps,
  ProfileOrder,
  ProfileSection,
} from '@stories/entities/profile/model/demo';
import type { AuthScenario } from '@stories/features/auth/model/authDemo';
import { ProfileContent } from '@stories/widgets/profile/ui/ProfileContent';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { FooterCookie } from '@stories/shared/ui/footer-cookie/FooterCookie';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import { productPrice } from '@stories/entities/product/model/productInfo';
import {
  HomeHeader,
  type HeaderSection,
  type HomeTarget,
} from '@stories/widgets/header/ui/HomeHeader';
import { HomeFooter } from '@stories/widgets/footer/ui/HomeFooter';
import { VkModal } from '@stories/widgets/home/ui/vk-modal/VkModal';
import { useBasket } from '@stories/widgets/cart/model/useBasket';
import type { Counts } from '@stories/widgets/cart/model/summary';
import { BasketPanel } from '@stories/widgets/cart/ui/basket/BasketPanel';
import './StoreLayout.scss';

export interface StoreActions extends ReturnType<typeof useBasket> {
  city: string;
  changeCity: (name: string) => void;
  openCart: () => void;
}

export interface StoreLayoutProps {
  city: string;
  items: ProductItem[];
  showCookie?: boolean;
  showCityConfirmation?: boolean;
  showVk?: boolean;
  snowfall?: ReactNode;
  winter?: boolean;
  initialCounts?: Counts;
  initialBasket?: 'summary' | 'checkout';
  session: DemoSession;
  authScenario?: AuthScenario;
  profileSection?: ProfileSection;
  onProfileNavigate: ProfileContentProps['onNavigate'];
  cartPage?: boolean;
  catalogPage?: boolean;
  activeSection?: HeaderSection;
  loadCityItems?: (city: string) => ProductItem[] | null;
  allergensUrl?: string;
  cartRecommendationIds?: string[];
  onNavigate: (target: HomeTarget) => void;
  onCategory: (id: string) => void;
  onCartPage?: () => void;
  onDocument?: (slug: string) => void;
  onCityChange?: (city: string) => void;
  children: (actions: StoreActions) => ReactNode;
}

function StoreContent({
  render,
  actions,
}: {
  render: StoreLayoutProps['children'];
  actions: StoreActions;
}) {
  return render(actions);
}

export function StoreLayout({
  items,
  city,
  snowfall,
  winter,
  showCookie,
  showCityConfirmation,
  showVk,
  initialCounts = {},
  initialBasket,
  session,
  authScenario,
  profileSection,
  onProfileNavigate,
  cartPage,
  catalogPage,
  allergensUrl,
  cartRecommendationIds = [],
  activeSection,
  loadCityItems,
  onNavigate,
  onCategory,
  onCartPage,
  onDocument,
  onCityChange,
  children,
}: StoreLayoutProps) {
  const root = useRef<HTMLDivElement>(null);
  const [localCity, setLocalCity] = useState(city);
  const selectedCity = onCityChange ? city : localCity;
  const [confirming, setConfirming] = useState(Boolean(showCityConfirmation));
  const [switching, setSwitching] = useState(false);
  const [cityAlert, setCityAlert] = useState('');
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  const [vkOpen, setVkOpen] = useState(Boolean(showVk));
  const [authOpen, setAuthOpen] = useState(false);
  const mobile = useHomeMobileLayout();
  const [basket, setBasket] = useState(initialBasket);
  const wide = useMediaQuery('(min-width:1200px)', { noSsr: true });
  const asPage = cartPage && !basket;
  const [repeat, setRepeat] = useState<{
    order: ProfileOrder;
    revision: number;
    city: string;
    session: number;
  }>();
  const actions = useBasket(items, initialCounts, selectedCity);
  const { cart, changeQuantity, applyPromo, notice, dismissNotice } = actions;
  const { count, total, catalog } = cart;
  const recommendations = useMemo(() => {
    const byId = new Map(catalog.map((item) => [item.id, item]));
    return cartRecommendationIds.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }, [catalog, cartRecommendationIds]);

  function changeCity(next: string) {
    if (next === selectedCity || pending.current !== undefined) return;
    function commit() {
      applyPromo('');
      (onCityChange ?? setLocalCity)(next);
    }
    if (!loadCityItems) return commit();
    setSwitching(true);
    // Время ожидания локального каталога даёт проверить блокировку второго нажатия.
    pending.current = window.setTimeout(() => {
      pending.current = undefined;
      setSwitching(false);
      const nextItems = loadCityItems(next);
      if (!nextItems) {
        setCityAlert(
          'Не удалось переключить город. Корзина не изменилась, попробуйте ещё раз.'
        );
        return;
      }
      const ids = new Set(nextItems.map((item) => item.id));
      const missing = cart.lines.filter(({ product }) => !ids.has(product.id));
      for (const { product } of missing) changeQuantity(product.id, 0);
      if (missing.length) {
        const names = missing.map(({ product }) => product.name).join(', ');
        setCityAlert(
          `В меню города ${next} нет: ${names}. Эти товары удалены из корзины.`
        );
      }
      commit();
    }, 650);
  }
  function openCart() {
    if (cartPage && wide) setBasket('summary');
    else if (cartPage) root.current?.scrollIntoView();
    else if (onCartPage) onCartPage();
    else setBasket('summary');
  }
  function requestAuth() {
    // На телефоне оформление остаётся под формой входа, на П/Д оно закрывается.
    if (!mobile && !cartPage) setBasket(undefined);
    setAuthOpen(true);
  }
  const panel = (
    <BasketPanel
      key={[selectedCity, session.revision, repeat?.revision].join(':')}
      previousOrder={
        repeat?.city === selectedCity && repeat.session === session.revision
          ? repeat.order
          : undefined
      }
      authenticated={!!session.user}
      onRequestAuth={requestAuth}
      email={session.user?.email}
      onEmailChange={(email) =>
        session.setUser((user) => user && { ...user, email })
      }
      addresses={session.user ? session.addresses : undefined}
      onAddressesChange={session.setAddresses}
      open={!!basket || !!cartPage}
      startCheckout={asPage || basket === 'checkout'}
      asPage={asPage}
      onClose={() => (asPage ? onNavigate('home') : setBasket(undefined))}
      city={selectedCity}
      onCityChange={(next) => {
        changeCity(next);
        if (!cartPage) setBasket('checkout');
      }}
      cart={cart}
      onApplyPromo={applyPromo}
      onQuantityChange={changeQuantity}
      recommendations={count ? recommendations : undefined}
      allergensUrl={allergensUrl}
    />
  );

  return (
    <div className="store-home" ref={root}>
      <HomeHeader
        activeSection={cartPage ? 'cart' : activeSection}
        basketOpen={!!basket}
        onCityClose={() => setConfirming(false)}
        city={selectedCity}
        onCityChange={changeCity}
        onCategory={onCategory}
        onNavigate={onNavigate}
        winter={winter}
        snowfall={snowfall}
        showCityConfirmation={showCityConfirmation}
        onDocument={onDocument}
        cartTotal={total}
        cartCount={count}
        onCartOpen={openCart}
        authenticated={!!session.user}
        onSignIn={session.signIn}
        authOpen={authOpen}
        onAuthOpenChange={setAuthOpen}
        authScenario={authScenario}
        profileActive={!!profileSection}
        profileName={session.user?.name}
        hasUpdates={session.hasUpdates}
      />
      {profileSection && session.user ? (
        <ProfileContent
          city={selectedCity}
          section={profileSection}
          session={session}
          onNavigate={onProfileNavigate}
          onSignOut={() => {
            setRepeat(undefined);
            setBasket(undefined);
            onProfileNavigate('home');
          }}
          onRepeatOrder={(order) => {
            if (!actions.repeatOrder(order)) return false;
            setRepeat((last) => ({
              order,
              revision: (last?.revision ?? 0) + 1,
              city: selectedCity,
              session: session.revision,
            }));
            openCart();
            return true;
          }}
          onApplyPromo={applyPromo}
        />
      ) : (
        <StoreContent
          render={children}
          actions={{ ...actions, city: selectedCity, changeCity, openCart }}
        />
      )}
      {panel}
      <HomeFooter
        cartLabel={
          (catalogPage || profileSection) && count > 0
            ? productPrice(String(total))
            : undefined
        }
        onCartOpen={openCart}
        onDocument={onDocument}
        onCategory={onCategory}
        city={selectedCity}
        onNavigate={(target) =>
          target === 'home' && catalogPage
            ? root.current?.scrollIntoView()
            : onNavigate(target)
        }
      />
      {showCookie && (
        <FooterCookie
          onPolicy={onDocument && (() => onDocument('politika-legal'))}
          cityName={selectedCity === 'Самара' ? 'samara' : 'togliatti'}
        />
      )}
      {switching && <BlockingLoader label="Смена города" />}
      {cityAlert && (
        <ModalAlert message={cityAlert} onClose={() => setCityAlert('')} />
      )}
      {showVk && !confirming && !switching && !cityAlert && (
        <VkModal
          open={vkOpen}
          onClose={() => setVkOpen(false)}
          city={selectedCity}
        />
      )}
      {notice && <ModalAlert message={notice} onClose={dismissNotice} />}
    </div>
  );
}
