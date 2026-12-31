import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import type { HeaderCategory } from '@stories/widgets/header/ui/HeaderView';
import type { SiteCity } from '@/site/shared/model/siteTypes';
import Script from 'next/script';

import useMediaQuery from '@mui/material/useMediaQuery';

import { roboto } from '@/site/shared/ui/Font';
import { SiteStyles } from '@/site/shared/ui/SiteStyles';

import { useFirstOpen } from '@/site/shared/lib/useFirstOpen';
import ModalAuth from '@/site/features/auth/ui/AuthDialog';
import HolidayHours from '@/site/widgets/header/ui/HolidayHours';
import SiteHeader from '@/site/widgets/header/ui/SiteHeader';
import ModalAlert from '@/site/widgets/header/ui/alert';

import ModalActiveVK from '@/site/widgets/header/ui/ModalActiveVK';
import { isSecurityNoticeAccountRoute } from '@/site/widgets/profile-notice/model/noticeModel';
import SbpReturnHandler from '@/site/widgets/cart/ui/sbpReturnHandler';

import { BlockingLoader } from '@stories/shared/ui/blocking-loader/BlockingLoader';

import {
  useHeaderStoreNew,
  useHomeStore,
  useCartStore,
  useProfileStore,
} from '@/site/entities/session';

import { useRouter } from 'next/router';

import Cookies from 'js-cookie';
import {
  getLocalStorageJson,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import { BREAKPOINTS, LEGACY_BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import { savedCityAction } from '@/site/shared/routing/savedCity';
import { isCitySwitchActive } from '@/site/features/city/model/switchCity';

type HeaderProps = {
  city: string;
  city_list: SiteCity[];
  cats?: HeaderCategory[];
};

const OrderDialog = dynamic(
  () => import('@/site/widgets/order/ui/OrderDialog'),
  { ssr: false }
);

function MobileOrderDialog() {
  const open = useProfileStore((state) => state.openModal);
  return open ? (
    <SiteStyles group="profile">
      <OrderDialog mobile />
    </SiteStyles>
  ) : null;
}

const BasketPC = dynamic(() => import('@/site/widgets/cart/ui/basketPC'), {
  ssr: false,
});
const BasketModalPC = dynamic(
  () => import('@/site/widgets/cart/ui/basketModalPC'),
  { ssr: false }
);
const ModalAddr = dynamic(
  () => import('@/site/features/address/ui/AddressForm'),
  { ssr: false }
);
const ModalCity = dynamic(() => import('@/site/features/city/ui/ModalCity'), {
  ssr: false,
});
const SelectAddress = dynamic(
  () => import('@/site/widgets/header/ui/selectAddress'),
  { ssr: false }
);
const SecurityIncidentNotice = dynamic(
  () => import('@/site/widgets/profile-notice/ui/SecurityIncidentNotice'),
  { ssr: false }
);

function PlaceDialogs({ city, cities }: { city: string; cities: SiteCity[] }) {
  const showCity = useHeaderStoreNew(
    (state) => state.openCityModal || state.openCityModalList
  );
  const showAddress = useHeaderStoreNew(
    (state) => state.openModalSelectAddress
  );
  return (
    <>
      {showCity && <ModalCity city={city} cities={cities} />}
      {showAddress && <SelectAddress />}
    </>
  );
}

function DesktopDialogs({
  city,
  isCartPage,
}: {
  city: string;
  isCartPage: boolean;
}) {
  const basket = useFirstOpen(useHeaderStoreNew((state) => state.openBasket));
  const address = useFirstOpen(
    useProfileStore((state) => state.isOpenModalAddr)
  );
  const checkout = useFirstOpen(
    useCartStore((state) =>
      Boolean(
        state.openModalBasket ||
        state.openConfirmForm ||
        state.openMailForm ||
        state.openDopsForm ||
        state.openPayForm ||
        state.openDataTimePicker
      )
    )
  );
  return (
    <>
      {(basket || checkout) && (
        <SiteStyles group="cart">
          {basket && <BasketPC />}
          {checkout && (
            <BasketModalPC cityName={city} isCartPage={isCartPage} />
          )}
        </SiteStyles>
      )}
      {address && (
        <SiteStyles group="profile">
          <ModalAddr city={city} />
        </SiteStyles>
      )}
    </>
  );
}

export default React.memo(function Header(props: HeaderProps) {
  if (!props.city || !Array.isArray(props.city_list) || !props.city_list.length)
    return null;
  return <HeaderShell {...props} />;
});

function HeaderShell({ city, city_list, cats }: HeaderProps) {
  const router = useRouter();

  const currentCity = city_list.find((item) => item?.link === city);

  const thisCityRU = currentCity?.name ?? '';

  // Сохранённый город один на все вкладки. Если его сменили в другой вкладке,
  // эта страница уходит в сохранённый город; если города ещё нет — запоминаем
  // тот, на который пришли по ссылке.
  useEffect(() => {
    if (!currentCity) return;

    const syncCity = () => {
      if (isCitySwitchActive()) return;
      const action = savedCityAction(
        city,
        Cookies.get('city') ?? '',
        window.location
      );
      if (action.redirect) {
        window.location.replace(action.redirect);
        return;
      }
      if (!action.save) return;
      if (getLocalStorageJson<{ link?: string }>('setCity')?.link !== city) {
        setLocalStorageItem('setCity', JSON.stringify(currentCity));
      }
      if (Cookies.get('city') !== city) {
        Cookies.set('city', city, { expires: 365, path: '/', sameSite: 'Lax' });
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncCity();
    };

    syncCity();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', syncCity);
    window.addEventListener('focus', syncCity);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', syncCity);
      window.removeEventListener('focus', syncCity);
    };
  }, [city, currentCity]);

  const matchesDev = useMediaQuery(
    `screen and (max-width: ${LEGACY_BREAKPOINTS.mobileMax}px)`
  );
  const isHeaderMobile = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );

  const [setMatches11, matches, checkToken, isShowLoad, isAuth, saveYToken] =
    useHeaderStoreNew((state) => [
      state?.setMatches11,
      state?.matches,
      state?.checkToken,
      state?.isShowLoad,
      state.isAuth,
      state.saveYToken,
    ]);
  const getItemsCat = useHomeStore((state) => state.getItemsCat);

  useEffect(() => {
    if (typeof window != 'undefined') {
      if (location.protocol !== 'https:' && location.hostname != 'localhost') {
        location.replace(
          `https:${location.href.substring(location.protocol.length)}`
        );
      }

      void checkToken();
      const syncToken = (event: StorageEvent) => {
        if (event.key === 'token' || event.key === null) void checkToken();
      };
      window.addEventListener('storage', syncToken);
      return () => window.removeEventListener('storage', syncToken);
    }
  }, [checkToken]);

  useEffect(() => {
    if (city && city.length > 0) {
      getItemsCat('home', city);
    }
  }, [city, getItemsCat]);

  useEffect(() => {
    if (matches !== matchesDev) {
      if (setMatches11) {
        setMatches11(matchesDev);
      }
    }
  }, [matchesDev, matches, setMatches11]);

  useEffect(() => {
    if (isAuth == 'auth') {
      try {
        window.ym?.(47085879, 'getClientID', function (clientID: string) {
          saveYToken(clientID);
        });
      } catch {}
    }
  }, [isAuth, saveYToken]);

  return (
    <div
      className={roboto.variable}
      style={{ overflow: 'auto', display: 'block' }}
    >
      {(city === 'samara' || city === 'togliatti') && <HolidayHours />}
      <Script
        src="https://yastatic.net/s3/passport-sdk/autofill/v1/sdk-suggest-with-polyfills-latest.js"
        strategy="afterInteractive"
      />
      <Script
        src="https://yastatic.net/s3/passport-sdk/autofill/v1/sdk-suggest-token-with-polyfills-latest.js"
        strategy="afterInteractive"
      />

      {isShowLoad && <BlockingLoader />}

      <PlaceDialogs city={thisCityRU} cities={city_list} />
      <SiteHeader
        city={city}
        cityRu={thisCityRU}
        catList={cats}
        mobile={isHeaderMobile}
      />
      {isHeaderMobile ? (
        <MobileOrderDialog />
      ) : (
        <DesktopDialogs
          city={city}
          isCartPage={router.pathname === '/[city]/cart'}
        />
      )}

      <ModalActiveVK city={city} />
      <ModalAuth city={city} />
      <ModalAlert />
      <SbpReturnHandler city={city} />
      {isSecurityNoticeAccountRoute(router.pathname) && (
        <SecurityIncidentNotice city={city} pathname={router.pathname} />
      )}
    </div>
  );
}
