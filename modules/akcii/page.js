import React, { useEffect, memo } from 'react';
import { useHomeStore } from '@/components/store';

import AkciiPC from './PC/akciiPC';
import AkciiMobile from './mobile/akciiMobile';

import ModalCardItemPC from '../home/cardItem/modalCardItemPC';
import ModalItemPC from '../home/cardItem/modal_item_PC';
import ModalCardItemMobile from '../home/cardItem/modalCardItemMobile';
import ModalItemMobile from '../home/cardItem/modal_item_Mobile';

import AkciiItemPC from './PC/akciiItemPC';
import AkciiItemMobile from './mobile/akciiItemMobile';

import Meta from '@/components/meta.js';
import useMediaQuery from '@mui/material/useMediaQuery';
import { BREAKPOINTS } from '@/utils/breakpoints';

import { useSearchParams } from 'next/navigation';
//import { set } from 'lodash';

let click = false;

export default memo(function AkciiPage({ page, banner, initialBanners = [] }) {
  const isMobileAkciiLayout = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );

  const [pageBanner, bannerList] = useHomeStore((state) => [
    state.pageBanner,
    state.bannerList,
  ]);

  const searchParams = useSearchParams();

  const search = searchParams.get('akcia');

  useEffect(() => {
    if (bannerList.length > 0 && search?.length > 0) {
      const targetEl = document.getElementById(`${search}`);
      if (!targetEl) return;

      const observer = new ResizeObserver(() => {
        targetEl.scrollIntoView({ behavior: 'smooth', offset: 100 });
      });
      observer.observe(targetEl);

      let state = {},
        title = '',
        url = window.location.pathname;

      window.history.pushState(state, title, url);

      return () => observer.disconnect();
    }
  }, [search, bannerList]);

  useEffect(() => {
    if (page?.is_one_actia == true && pageBanner && click == false) {
      ymDataLayer.push({
        ecommerce: {
          promoClick: {
            promotions: [
              {
                id: pageBanner?.id,
                name: pageBanner?.title,
                creative: pageBanner?.name,
                position: 1,
              },
            ],
          },
        },
      });

      click = true;

      setTimeout(() => {
        click = false;
      }, 3000);
    }
  }, [pageBanner]);

  //console.log('page', page)
  //console.log('pageBanner', pageBanner, banner)

  if (page?.is_one_actia == true) {
    const isMatchingPageBanner =
      Boolean(pageBanner) &&
      (!banner ||
        (banner?.id != null && pageBanner?.id != null
          ? String(pageBanner.id) === String(banner.id)
          : String(pageBanner?.link || '') === String(banner?.link || '')));
    const currentBanner = isMatchingPageBanner
      ? pageBanner
      : (banner ?? pageBanner);

    return (
      <Meta
        title={
          currentBanner && currentBanner?.seo_title?.length > 0
            ? currentBanner?.seo_title
            : page?.title
        }
        description={
          currentBanner && currentBanner?.seo_desc?.length > 0
            ? currentBanner?.seo_desc
            : page?.description
        }
        robots={page?.robots}
      >
        {isMobileAkciiLayout ? (
          <div className="akciiMobile onePage" style={{ marginTop: 100 }}>
            <AkciiItemMobile
              actia={currentBanner}
              is_one_actia={page?.is_one_actia}
            />
          </div>
        ) : (
          <div className="akciiPC onePage">
            <AkciiItemPC
              actia={currentBanner}
              is_one_actia={page?.is_one_actia}
            />
          </div>
        )}
      </Meta>
    );
  }

  return (
    <Meta title={page?.title ?? ''} description={page?.description ?? ''}>
      {isMobileAkciiLayout ? (
        <>
          <AkciiMobile initialBanners={initialBanners} />
          <ModalItemMobile />
          <ModalCardItemMobile />
        </>
      ) : (
        <>
          <AkciiPC initialBanners={initialBanners} />
          <ModalCardItemPC />
          <ModalItemPC />
        </>
      )}
    </Meta>
  );
});
