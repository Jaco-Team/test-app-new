import { memo, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMediaQuery } from '@/ui/PageMaterial';
import FooterMobile from '@/modules/footer/footerMobile';
import { FooterContent } from '@stories/widgets/footer/ui/FooterContent';
import { FooterCookie } from '@stories/shared/ui/footer-cookie/FooterCookie';
import { useCitiesStore, useFooterStore, useHomeStore } from './store';
import { getLocalStorageItem, setLocalStorageItem } from '@/utils/browserStorage';
import { BREAKPOINTS } from '@/utils/breakpoints';

export default memo(function Footer({ cityName, active_page, links }) {
  const mobile = useMediaQuery(`screen and (max-width: ${BREAKPOINTS.mobileMax}px)`);
  const [withCookie, setWithCookie] = useState(false);
  const city = useCitiesStore((state) => state.thisCity === cityName ? state.thisCityRu : '');
  const filtered = useHomeStore((state) => active_page === 'home' &&
    Boolean(state.badge_filter || state.tag_filter || state.text_filter));
  const [storeLinks, linksCity, getData, setLinks] = useFooterStore((state) => [
    state.links, state.linksCity, state.getData, state.setLinks,
  ]);
  const hasStoreLinks = linksCity === cityName && Boolean(storeLinks && Object.keys(storeLinks).length);
  const hasPropLinks = Boolean(links && Object.keys(links).length);

  useEffect(() => {
    if (hasPropLinks) {
      setLinks(links, cityName);
    } else if (!hasStoreLinks && cityName) {
      getData('contacts', cityName);
    }
  }, [cityName, getData, hasPropLinks, hasStoreLinks, links, setLinks]);

  useEffect(() => {
    setWithCookie(!getLocalStorageItem('setCookie')?.length);
  }, []);

  function acceptCookie() {
    setLocalStorageItem('setCookie', true);
    setWithCookie(false);
  }

  const Content = mobile ? FooterMobile : FooterContent;
  return (
    <>
      <Content
        city={city || cityName}
        base={`/${cityName}`}
        page={active_page}
        links={hasPropLinks ? links : hasStoreLinks ? storeLinks : undefined}
        Link={Link}
        filtered={filtered}
        mobile={mobile}
        withCookie={withCookie}
      />
      {withCookie && <FooterCookie cityName={cityName} onAccept={acceptCookie} />}
    </>
  );
});
