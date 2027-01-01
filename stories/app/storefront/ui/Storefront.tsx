import { useRef, useState } from 'react';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { readSbpReturn } from '@/storefront/shared/lib/sbpReturn';
import { PaymentReturnNotice } from './PaymentReturnNotice';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { shouldShowCategoryHeadings } from '@/storefront/shared/seo/seoHeadings';
import HeaderSnowfall from '@/storefront/shared/ui/winter/HeaderSnowfall';
import WinterPreview from '@/storefront/shared/ui/winter/WinterPreview';
import { CitySelection } from '@stories/pages/city-selection/ui/CitySelection';
import { getCleaningSchedule } from '@/storefront/shared/lib/cleaningSchedules';
import { Cleaning } from '@stories/pages/service/ui/Cleaning';
import { promotionsForCity } from '@stories/widgets/promotions/model/fixtures';
import { NotFound } from '@/storefront/pages/service/ui/NotFound';
import { PaymentStatus } from '@stories/pages/service/ui/PaymentStatus';
import {
  HomeCatalog,
  type CatalogHandle,
} from '@stories/pages/home/ui/HomeCatalog';
import {
  cityCatalog,
  menuSection,
} from '@stories/pages/home/model/storeCatalog';
import { homeFixture } from '@stories/pages/home/model/fixtures';
import { AboutContent } from '@/storefront/pages/about/ui/AboutContent';
import { PromotionsContent } from '@stories/pages/promotions/ui/PromotionsContent';
import type {
  ProfileScenario,
  ProfileSection,
} from '@stories/entities/profile/model/demo';
import {
  storefrontSessionKey,
  useDemoSession,
} from '@stories/entities/profile/model/useDemoSession';
import type { AuthScenario } from '@stories/features/auth/model/authDemo';
import {
  DocsContent,
  isDocumentPage,
} from '@stories/pages/docs/ui/DocsContent';
import { ContactsPage } from '@stories/pages/contacts/ui/ContactsPage';
import { SitemapContent } from '@stories/pages/sitemap/ui/SitemapContent';
import {
  StoreLayout,
  type StoreActions,
} from '@stories/pages/home/ui/StoreLayout';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import type { Counts } from '@stories/widgets/cart/model/summary';
import type { HomeTarget } from '@stories/widgets/header/ui/HomeHeader';
import header from '@stories/fixtures/header.togliatti.json';

const categories = header.main_cat.flatMap((group) => [group, ...group.cats]);
const profileSections: ProfileSection[] = [
  'account',
  'address',
  'profile',
  'zakazy',
  'promokody',
];
const isProfile = (name: string): name is ProfileSection =>
  profileSections.some((key) => key === name);
const snow = {
  shape: 'mixed',
  intensity: 10,
  density: 10,
  speed: 2,
  size: 3,
  direction: 0,
};
const { cartRecommendationIds, allergensUrl } = homeFixture;

interface StorefrontProps {
  path?: string;
  initialCounts?: Counts;
  showCookie?: boolean;
  winter?: boolean;
  showCityConfirmation?: boolean;
  showVk?: boolean;
  citySwitch?: 'unavailable' | 'error';
  authenticated?: boolean;
  emptyProfile?: boolean;
  profileScenario?: ProfileScenario;
  authScenario?: AuthScenario;
  yandexReturn?: 'success' | 'error';
}

// Навигация внутри одного canvas. Переход на другую страницу не сбрасывает город и заказ.
export function Storefront({
  path = '/togliatti',
  initialCounts,
  showCookie,
  winter = true,
  showCityConfirmation,
  showVk,
  citySwitch,
  authenticated,
  emptyProfile,
  profileScenario,
  authScenario,
  yandexReturn,
}: StorefrontProps) {
  // Воспроизводим только итог ответа checkAuthYandex. Реальные коды из URL браузера не читаем.
  const [route, setRoute] = useState(() =>
    yandexReturn ? path.split('?')[0] : path
  );
  const [providerError, setProviderError] = useState(yandexReturn === 'error');
  const history = useRef<{ path: string; scroll: number }[]>([]);
  const menu = useRef<CatalogHandle>(null);
  const mobile = useHomeMobileLayout();
  const url = new URL(route, 'https://jacofood.ru');
  const [area, screen = '', slug = '', rest] = url.pathname
    .split('/')
    .filter(Boolean);
  const city = area === 'samara' ? 'Самара' : 'Тольятти';
  const session = useDemoSession(
    city,
    yandexReturn === 'success' || authenticated,
    authenticated === undefined && !yandexReturn
      ? storefrontSessionKey
      : undefined,
    emptyProfile,
    profileScenario
  );
  const base = city === 'Самара' ? '/samara' : '/togliatti';
  const category = screen === 'menu' ? slug || 'menu' : '';
  const isCatalog = !screen || screen === 'menu' || screen === 'winter-preview';
  // Обе выгрузки содержат одинаковые блюда. Для проверки переноса исключаем две позиции в Самаре.
  function catalogFor(name: string) {
    const data = cityCatalog(name);
    if (citySwitch !== 'unavailable' || name !== 'Самара') return data;
    const available = ({ id }: { id: string }) => id !== '172' && id !== '135';
    return {
      ...data,
      items: data.items.filter(available),
      groups: data.groups.map((group) => ({
        ...group,
        items: group.items.filter(available),
      })),
    };
  }
  const source = catalogFor(city);
  const selected = category ? menuSection(city, category, source) : source;
  const paymentReturn =
    screen === 'zakazy' &&
    readSbpReturn(Object.fromEntries(url.searchParams), route).requested;
  const itemKey = url.searchParams.get('item');

  function go(next: string) {
    const path = next.startsWith('/') ? next : next ? base + '/' + next : base;
    if (path !== route)
      history.current.push({ path: route, scroll: window.scrollY });
    setRoute(path);
    window.scrollTo(0, 0);
  }
  function navigate(target: HomeTarget) {
    if (target === 'menu' && isCatalog) return menu.current?.showMenu();
    const pages = {
      home: '',
      menu: 'menu',
      promotions: 'akcii',
      about: 'about',
      contacts: 'contacts',
      docs: 'document',
      profile: mobile ? 'account' : 'zakazy',
    };
    go(pages[target]);
  }
  function goBack() {
    const previous = history.current.pop();
    setRoute(previous?.path ?? base);
    requestAnimationFrame(() => window.scrollTo(0, previous?.scroll ?? 0));
  }
  function visitCategory(id: string) {
    const next = categories.find((group) => group.id === id);
    if (!next) return;
    if (next.link === slug) menu.current?.showMenu();
    else go('menu/' + next.link);
  }
  const selectCity = (name: string) =>
    go(name === 'Самара' ? '/samara' : '/togliatti');
  const missing = (
    <NotFound homeHref={base} onHome={() => go('')} goBack={goBack} />
  );
  if (!area)
    return (
      <CitySelection
        showCookie={showCookie}
        onSelect={selectCity}
        onPolicy={() => go('politika-legal')}
      />
    );
  if (rest) return missing;
  if (area === 'cleaning' && getCleaningSchedule(screen, slug)) {
    return <Cleaning location={screen} documentSlug={slug} />;
  }
  if (!['samara', 'togliatti'].includes(area) || !selected) return missing;
  if (
    slug &&
    screen !== 'menu' &&
    (screen !== 'akcii' ||
      !promotionsForCity(city).some(
        (offer) => offer.slug.toLowerCase() === slug.toLowerCase()
      ))
  )
    return missing;
  if (
    !isCatalog &&
    !isProfile(screen) &&
    !isDocumentPage(screen) &&
    ![
      'about',
      'contacts',
      'sitemap',
      'akcii',
      'cart',
      'only_pay_page',
    ].includes(screen)
  )
    return missing;
  if (isProfile(screen) && !session.user && !paymentReturn) {
    setRoute(base);
    return null;
  }
  if (!mobile && (screen === 'account' || screen === 'address')) {
    setRoute(base + '/profile');
    return null;
  }
  if (screen === 'only_pay_page')
    return <PaymentStatus token={url.searchParams.get('token')} />;

  function renderPage(actions: StoreActions) {
    const { cart, changeQuantity, applyPromo } = actions;
    const product =
      itemKey &&
      cart.catalog.find(
        (item) =>
          item.id === itemKey ||
          item.link.toLowerCase() === itemKey.toLowerCase()
      );
    if (isCatalog && selected) {
      return (
        <>
          <HomeCatalog
            key={url.pathname + url.searchParams.has('novinki')}
            novinki={url.searchParams.has('novinki')}
            {...selected}
            {...actions}
            catalogRef={menu}
            navigationGroups={slug ? source.groups : undefined}
            routeCategory={categories.find((group) => group.link === slug)?.id}
            onCategory={slug ? visitCategory : undefined}
            showHeadings={shouldShowCategoryHeadings(category)}
            allergensUrl={allergensUrl}
          />
          {product && (
            <ProductModal
              product={product}
              isOpen
              onClose={() => setRoute(url.pathname)}
              catalog={cart.catalog}
              allergensUrl={allergensUrl}
              onProductQuantityChange={changeQuantity}
              onQuantityChange={(value) => changeQuantity(product.id, value)}
            />
          )}
        </>
      );
    }
    if (screen === 'cart') return null;
    if (paymentReturn) return <main aria-label="История заказов" />;
    if (screen === 'about')
      return <AboutContent city={city} onDocuments={() => go('document')} />;
    if (screen === 'contacts')
      return (
        <ContactsPage
          city={city}
          onCityChange={actions.changeCity}
          onlineMap={import.meta.env.MODE !== 'test'}
        />
      );
    if (screen === 'sitemap')
      return <SitemapContent city={city} onNavigate={go} />;
    if (screen === 'akcii')
      return (
        <PromotionsContent
          city={city}
          slug={slug}
          onSelect={(id) => go(id ? 'akcii/' + id : 'akcii')}
          onApply={applyPromo}
          counts={cart.counts}
          onQuantityChange={changeQuantity}
        />
      );
    return <DocsContent city={city} slug={screen} onSelect={go} />;
  }

  const site = (
    <StoreLayout
      city={city}
      items={source.items}
      initialCounts={initialCounts}
      session={session}
      authScenario={authScenario}
      profileSection={isProfile(screen) ? screen : undefined}
      onProfileNavigate={(target) => go(target === 'home' ? '' : target)}
      activeSection={
        isCatalog
          ? 'menu'
          : screen === 'akcii'
            ? 'promotions'
            : screen === 'contacts'
              ? 'contacts'
              : 'docs'
      }
      loadCityItems={(name) =>
        citySwitch === 'error' ? null : catalogFor(name).items
      }
      showCityConfirmation={showCityConfirmation}
      showVk={showVk}
      catalogPage={isCatalog}
      cartPage={screen === 'cart'}
      onCartPage={mobile ? () => go('cart') : undefined}
      showCookie={showCookie}
      allergensUrl={allergensUrl}
      cartRecommendationIds={cartRecommendationIds}
      onCityChange={(name) =>
        go(
          (name === 'Самара' ? '/samara' : '/togliatti') +
            url.pathname.slice(base.length)
        )
      }
      winter={winter}
      snowfall={
        winter &&
        screen !== 'winter-preview' && <HeaderSnowfall settings={snow} />
      }
      onDocument={go}
      onNavigate={navigate}
      onCategory={(id) => {
        if (isCatalog && !slug) menu.current?.showCategory(id);
        else visitCategory(id);
      }}
    >
      {renderPage}
    </StoreLayout>
  );
  return (
    <>
      {screen === 'winter-preview' ? (
        <WinterPreview>{site}</WinterPreview>
      ) : (
        site
      )}
      {paymentReturn && (
        <PaymentReturnNotice
          key={String(!!session.user)}
          signedIn={!!session.user}
        />
      )}
      {providerError && (
        <ModalAlert
          message="Не удалось войти через Яндекс ID. Попробуйте ещё раз."
          onClose={() => setProviderError(false)}
        />
      )}
    </>
  );
}
