import '@fontsource/roboto/100.css';
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import '@fontsource/roboto/900.css';
import '@fontsource/roboto-condensed/500.css';
import 'swiper/css';

import '../styles/globals.scss';
import '@/storefront/shared/ui/button/SiteButton.scss';

import '../styles/akcii/akciiPC.scss';
import '../styles/akcii/akciiMobile.scss';
import '@/storefront/widgets/promotions/ui/promotion-detail/PromotionControls.scss';

import '../styles/cart/cartMobile.scss';
import '../styles/cart/cartMenuMobile.scss';
import '../styles/cart/cartMapPoints.scss';

import '../styles/about/aboutPC.scss';
import '../styles/about/aboutMobile.scss';
import '../styles/about/documentMobile.scss';

import '../styles/pageText/pageTextMobile.scss';
import '../styles/pageText/pageTextPC.scss';
import '../public/health-reminder/health-reminder.css';

import '../styles/legal.scss';
import '../styles/jobs.scss';

import '../styles/contacts/contactsMobile.scss';
import '../styles/contacts/contactsPC.scss';
import '@/storefront/features/contacts/ui/contacts-menu/ContactControls.scss';
import '@/storefront/widgets/contacts/ui/map/MapRender.scss';

import '../styles/home/cardItemPC.scss';
import '../styles/home/cardItemMobile.scss';

import '../styles/home/bannersPC.scss';
import '../styles/home/bannersMobile.scss';
import '../styles/home/deliveryTitle.scss';
import '../styles/home/preFooterText.scss';

import '../styles/home/menuCatMobile.scss';

import '../styles/header/cityFormPC.scss';
import '../styles/header/cityFormMobile.scss';
import '@/storefront/entities/contacts/ui/CitySheetControls.scss';

import '../styles/header/headerPC.scss';
import '../styles/header/headerMobile.scss';
import '@/storefront/widgets/header/ui/HeaderControls.scss';

import '../styles/header/basketPC.scss';
import '../styles/header/basketModalPC.scss';

import '../styles/docsBreadcrumbs.scss';

import '../styles/footer/footerPC.scss';
import '../styles/footer/footerMobile.scss';

import '@/storefront/shared/ui/alert/ModalAlert.scss';
import '@/storefront/entities/contacts/ui/SelectAddress.scss';

import '../styles/header.scss';
import '../styles/badge_item.scss';

import '../styles/home/filter.scss';
import '@/storefront/widgets/home/ui/banner-modal/PromoModal.scss';

import '../styles/sitemap.scss';
import '../styles/recommendations.scss';
import '../styles/recommendationLayout.scss';
import '@/storefront/entities/product/ui/product-modal/ProductControls.scss';
import '../styles/recommendationToast.scss';

import { lazy, type ComponentProps, type PropsWithChildren } from 'react';
import SiteApp from '@/site/app/SiteApp';
import { SiteStyleBundles } from '@/site/shared/ui/SiteStyles';
import { importWithRetry } from '@/site/shared/lib/importWithRetry';

function Content({ children }: PropsWithChildren) {
  return <>{children}</>;
}

function withStyles(load: () => Promise<unknown>) {
  return lazy(async () => {
    await importWithRetry(load);
    return { default: Content };
  });
}

const bundles = {
  auth: withStyles(() => import('../styles/bundles/auth.scss')),
  cart: withStyles(() => import('../styles/bundles/cart.scss')),
  profile: withStyles(() => import('../styles/bundles/profile.scss')),
};

export default function App(props: ComponentProps<typeof SiteApp>) {
  return (
    <SiteStyleBundles.Provider value={bundles}>
      <SiteApp {...props} />
    </SiteStyleBundles.Provider>
  );
}
