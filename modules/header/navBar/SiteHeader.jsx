import { memo, useEffect } from 'react';
import { scroller } from 'react-scroll';
import Cookies from 'js-cookie';
import {
  useCartStore, useCitiesStore, useFooterStore, useHeaderStoreNew, useHomeStore, useProfileStore,
} from '@/components/store';
import { HeaderView } from '@stories/widgets/header/ui/HeaderView';
import SiteSnowfall from '@/modules/winterPreview/SiteSnowfall';
import { reachGoal } from '@/utils/metrika';
import { getLocalStorageJson } from '@/utils/browserStorage';
import { useCategoryClickReady } from '@/utils/useCategoryClickReady';
import { isEarlyCategoryClick } from '@/utils/earlyCategoryClick';
import { categoryHref, isCityHomePath, isPlainCategoryClick } from '@/utils/categoryNavigation';
import HeaderLogo from './HeaderLogo';

function currentSection(page) {
  switch (page) {
    case 'home':
    case 'category': return 'menu';
    case 'akcii': return 'promotions';
    case 'contacts': return 'contacts';
    case 'cart': return 'cart';
    case 'account':
    case 'address':
    case 'profile':
    case 'zakazy':
    case 'promokody': return 'profile';
    default: return page ? 'docs' : undefined;
  }
}

function sumItems(items) {
  return items.reduce((total, item) => total + Number(item.count) * Number(item.one_price), 0);
}

function cartTotal({ itemsOffDops, dopListCart, checkPromo, allPrice }) {
  if (checkPromo?.st && itemsOffDops.length && allPrice != null) return Number(allPrice);
  return sumItems(itemsOffDops) + sumItems(dopListCart);
}

function track(label) {
  reachGoal(`Клик в шапке ${label}`);
}

const targets = { promotions: 'Акции', contacts: 'Контакты', about: 'О компании' };

export default memo(function SiteHeader({ city, cityRu, catList, mobile }) {
  const categoryClickReady = useCategoryClickReady();
  const [
    activePage, openBasket, setActiveBasket, openCityModal, openCityModalList,
    setActiveModalCity, setActiveModalCityList, isAuth, token, openAuthModal, setActiveModalAuth,
  ] = useHeaderStoreNew(state => [
    state.activePage, state.openBasket, state.setActiveBasket, state.openCityModal, state.openCityModalList,
    state.setActiveModalCity, state.setActiveModalCityList, state.isAuth, state.token, state.openAuthModal,
    state.setActiveModalAuth,
  ]);
  const [shortName, color, hasUpdates, getUserInfo, getCounts, saveUserActions] = useProfileStore(state => [
    state.shortName, state.colorAccount?.login, state.count_promo > 0 || state.count_orders > 0,
    state.getUserInfo, state.getCountPromos_Orders, state.saveUserActions,
  ]);
  const [itemsCount, promoCheck, getInfoPromo] = useCartStore(state => [
    state.itemsCount, state.promoCheck, state.getInfoPromo,
  ]);
  const total = useCartStore(cartTotal);
  const cityName = useCitiesStore(state => state.thisCity === city ? state.thisCityRu : '');
  const allergensUrl = useFooterStore(state => state.linksCity === city ? state.links?.link_allergens : undefined);
  const [category, itemsCatCity, resetFilter] = useHomeStore(state => [
    state.category, state.itemsCatCity, state.resetFilter,
  ]);
  const categories = itemsCatCity === city && Array.isArray(category) && category.length
    ? category : Array.isArray(catList) ? catList : [];
  const signedIn = isAuth === 'auth';

  useEffect(() => {
    if (!mobile && !getLocalStorageJson('setCity')?.link) setActiveModalCity(true);
  }, [mobile, setActiveModalCity]);

  useEffect(() => {
    if (token) getUserInfo('profile', city, token);
  }, [token, city, getUserInfo]);

  useEffect(() => {
    if (!token) return;
    getCounts(city);
    const interval = setInterval(() => getCounts(city), 30000);
    return () => clearInterval(interval);
  }, [token, signedIn, city, getCounts]);

  function selectCategory(event, item) {
    if (isEarlyCategoryClick(event)) {
      resetFilter();
      return;
    }
    if (!isPlainCategoryClick(event)) return;
    const home = isCityHomePath(window.location.pathname, city);
    if (home) event.preventDefault();
    reachGoal(`Категория ${item.name}`);
    resetFilter();
    if (!home) return;
    requestAnimationFrame(() => {
      scroller.scrollTo(`cat${item.id}`, {
        duration: 200, delay: 0, smooth: 'easeInOutQuart', offset: -70, isDynamic: true,
      });
    });
  }

  function openProfile() {
    if (signedIn) {
      track(mobile ? 'Аккаунт' : 'Заказы');
    } else {
      track('Авторизация');
      setActiveModalAuth(true);
    }
  }

  function toggleCart() {
    if (!mobile) {
      setActiveBasket(!openBasket);
      if (openBasket) return;
    }
    saveUserActions('open_card', '', 0);
    if (mobile) {
      reachGoal('open_basket');
      return;
    }
    const promo = Cookies.get('promo_name');
    if (promo) getInfoPromo(promo, city);
    else promoCheck();
  }

  return (
    <HeaderView
      fixed mobile={mobile}
      logo={<HeaderLogo city={city} activePage={activePage} mobile={mobile} />}
      snowfall={<SiteSnowfall />}
      activeSection={currentSection(activePage)}
      links={{
        menu: `/${city}`, promotions: `/${city}/akcii`, contacts: `/${city}/contacts`,
        docs: `/${city}/document`, about: `/${city}/about`, cart: `/${city}/cart`,
        profile: `/${city}/${mobile ? 'account' : 'zakazy'}`,
      }}
      categories={categories}
      categoryNavigation={{
        city, ready: categoryClickReady,
        href: item => categoryHref(city, item.link) || `/${city}/menu`,
      }}
      onCategory={selectCategory}
      onCategoryDismiss={resetFilter}
      onNavigate={target => { if (targets[target]) track(targets[target]); }}
      documentsBase={`/${city}`}
      allergensUrl={allergensUrl}
      onDocument={(_, label) => track(label)}
      city={cityName || cityRu}
      cityOpen={openCityModal || openCityModalList}
      onCityOpen={() => mobile ? setActiveModalCityList(true) : setActiveModalCity(true)}
      signedIn={signedIn}
      profileName={shortName || ''}
      profileColor={color}
      hasUpdates={hasUpdates}
      authOpen={openAuthModal && !signedIn}
      onProfile={openProfile}
      basketOpen={openBasket}
      cartTotal={total}
      cartCount={Number(itemsCount)}
      onCartOpen={toggleCart}
      onBarClick={openBasket ? () => setActiveBasket(false) : undefined}
    />
  );
});
