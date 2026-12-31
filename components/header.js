import React, { useEffect } from 'react';
import Script from 'next/script';

import useMediaQuery from '@mui/material/useMediaQuery';

import { roboto } from '../ui/Font.js';

import ModalCityPC from '@/modules/header/modalCity/modalCityPC.js';
import ModalCityMobile from '@/modules/header/modalCity/modalCityMobile.js';
import ModalAuth from '@/modules/header/modalAuth/page.js';
import HolidayHours from '@/modules/header/HolidayHours';
import NavBarPC from '@/modules/header/navBar/navBarPC.js';
import NavBarMobile from '@/modules/header/navBar/navBarMobile.js';
import BasketPC from '@/modules/header/basket/basketPC.js';
import BasketModalPC from '@/modules/cart/basketModalPC.js';
import ModalAddr from '@/modules/profile/profile/modalAddr.jsx';
import ModalAlert from '@/modules/header/alert';
import SelectAddress from '@/modules/header/selectAddress.js';

import ModalActiveVK_pc from '@/modules/header/modalActiveVK/modalActiveVK_pc';
import ModalActiveVK_mobile from '@/modules/header/modalActiveVK/modalActiveVK_mobile';

import ModalPointClose_pc from '@/modules/header/modalPointClose/modalPointClose_pc';
import ModalPointClose_mobile from '@/modules/header/modalPointClose/modalPointClose_mobile';

import ModalSamaraEntranceWorks_pc from '@/modules/header/modalSamaraEntranceWorks/modalSamaraEntranceWorks_pc';
import ModalSamaraEntranceWorks_mobile from '@/modules/header/modalSamaraEntranceWorks/modalSamaraEntranceWorks_mobile';
import SecurityIncidentNotice from '@/modules/profile/securityIncidentNotice/SecurityIncidentNotice.jsx';
import SbpReturnHandler from '@/modules/cart/sbpReturnHandler';

import Backdrop from '@mui/material/Backdrop';
import CircularProgress from '@mui/material/CircularProgress';

import { useHeaderStoreNew, useHomeStore } from './store.js';

//import { initializeApp } from "firebase/app";
//import { getAnalytics } from "firebase/analytics";
//import { getPerformance } from "firebase/performance";

import { useRouter } from 'next/router';

import Cookies from 'js-cookie';
import {
  getLocalStorageJson,
  setLocalStorageItem,
} from '@/utils/browserStorage';
import { BREAKPOINTS, LEGACY_BREAKPOINTS } from '@/utils/breakpoints';
import { savedCityAction } from '@/utils/savedCity';
import { isCitySwitchActive } from '@/utils/switchCity';

export default React.memo(function header({ city, city_list, cats }) {
  const router = useRouter();

  // Initialize Firebase

  const currentCity = Array.isArray(city_list)
    ? city_list.find((item) => item?.link == city)
    : null;

  const thisCityRU = currentCity?.name ?? '';

  // Сохранённый город один на все вкладки. Если его сменили в другой вкладке,
  // эта страница уходит в сохранённый город; если города ещё нет — запоминаем
  // тот, на который пришли по ссылке.
  const currentCityLink = currentCity?.link;
  useEffect(() => {
    if (!currentCity) return;

    const syncCity = () => {
      if (isCitySwitchActive()) return;
      const action = savedCityAction(
        city,
        Cookies.get('city'),
        window.location
      );
      if (action.redirect) {
        window.location.replace(action.redirect);
        return;
      }
      if (!action.save) return;
      if (getLocalStorageJson('setCity')?.link !== city) {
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
  }, [city, currentCityLink]);

  if (!Array.isArray(city_list) || city_list.length === 0) {
    return null;
  }

  const matchesDev = useMediaQuery(
    `screen and (max-width: ${LEGACY_BREAKPOINTS.mobileMax}px)`
  );
  const isHeaderMobile = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );

  const [
    setMatches11,
    matches,
    checkToken,
    isShowLoad,
    setShowClosePoint,
    isAuth,
    saveYToken,
  ] = useHeaderStoreNew((state) => [
    state?.setMatches11,
    state?.matches,
    state?.checkToken,
    state?.isShowLoad,
    state?.setShowClosePoint,
    state.isAuth,
    state.saveYToken,
  ]);
  const [getItemsCat, category] = useHomeStore((state) => [
    state.getItemsCat,
    state.category,
  ]);

  useEffect(() => {
    if (typeof window != 'undefined') {
      // const firebaseConfig = {
      //   apiKey: process.env.NEXT_PUBLIC_YANDEX_TOKEN_FIREBASE,
      //   authDomain: "jacofoodsite.firebaseapp.com",
      //   projectId: "jacofoodsite",
      //   storageBucket: "jacofoodsite.appspot.com",
      //   messagingSenderId: "692082803779",
      //   appId: "1:692082803779:web:39a39963cd8bff927000f6"
      // };

      //const firebaseAPP = initializeApp(firebaseConfig);
      //const analytics = getAnalytics(firebaseAPP);
      //const perf = getPerformance(firebaseAPP);

      if (location.protocol !== 'https:' && location.hostname != 'localhost') {
        location.replace(
          `https:${location.href.substring(location.protocol.length)}`
        );
      }

      // if( location.hostname == 'new.jacofood.ru' ){
      //   location.replace(`https://jacofood.ru${location.href.substring(location.origin.length)}`);
      // }

      // if( location.hostname == 'www.jacofood.ru' ){
      //   location.replace(`https://jacofood.ru${location.href.substring(location.origin.length)}`);
      // }

      checkToken();
    }
  }, []);

  useEffect(() => {
    if (city && city.length > 0) {
      getItemsCat('home', city);
    }
  }, [city]);

  useEffect(() => {
    if (matches !== matchesDev) {
      if (setMatches11) {
        setMatches11(matchesDev);
      }
    }
  }, [matchesDev, matches]);

  useEffect(() => {
    if (isAuth == 'auth') {
      try {
        ym(47085879, 'getClientID', function (clientID) {
          saveYToken(clientID);
        });
      } catch (e) {}
    }
  }, [isAuth]);

  return (
    <div className={roboto.variable} style={{ overflow: 'auto', display: 'block' }}>
      {(city === 'samara' || city === 'togliatti') && <HolidayHours />}
      <Script
        src="https://yastatic.net/s3/passport-sdk/autofill/v1/sdk-suggest-with-polyfills-latest.js"
        strategy="afterInteractive"
      />
      <Script
        src="https://yastatic.net/s3/passport-sdk/autofill/v1/sdk-suggest-token-with-polyfills-latest.js"
        strategy="afterInteractive"
      />

      <Backdrop sx={{ color: '#fff', zIndex: 5000 }} open={isShowLoad}>
        <CircularProgress color="inherit" />
      </Backdrop>

      {isHeaderMobile ? (
        <>
          <NavBarMobile city={city} cityRu={thisCityRU} />
          <ModalCityMobile />
          <ModalActiveVK_mobile />
          <ModalPointClose_mobile />
          <ModalSamaraEntranceWorks_mobile city={city} />
        </>
      ) : (
        <>
          <NavBarPC city={city} cityRu={thisCityRU} catList={cats} />
          <ModalCityPC />
          <BasketPC />
          <BasketModalPC />
          <ModalAddr />
          <ModalActiveVK_pc />
          <ModalPointClose_pc />
          <ModalSamaraEntranceWorks_pc city={city} />
        </>
      )}

      <ModalAuth city={city} />
      <ModalAlert />
      <SbpReturnHandler city={city} />
      <SelectAddress />
      <SecurityIncidentNotice city={city} pathname={router.pathname} />
    </div>
  );
});
