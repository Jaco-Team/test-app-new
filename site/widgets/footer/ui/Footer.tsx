import { type ComponentProps, memo, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import FooterMobile from '@/site/widgets/footer/ui/footerMobile';
import { FooterContent } from '@/storefront/widgets/footer/ui/FooterContent';
import { FooterCookie } from '@/storefront/shared/ui/footer-cookie/FooterCookie';
import {
  useCitiesStore,
  useFooterStore,
  useHomeStore,
} from '@/site/entities/session';
import {
  getLocalStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';

export default memo(function Footer({
  cityName,
  active_page,
  links,
}: {
  cityName: string;
  active_page?: string;
  links?: ComponentProps<typeof FooterContent>['links'];
}) {
  const mobile = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );
  const [withCookie, setWithCookie] = useState(false);
  const city = useCitiesStore((state) =>
    state.thisCity === cityName ? state.thisCityRu : ''
  );
  const filtered = useHomeStore(
    (state) =>
      active_page === 'home' &&
      Boolean(state.badge_filter || state.tag_filter || state.text_filter)
  );
  const [storeLinks, linksCity, getData, setLinks] = useFooterStore((state) => [
    state.links,
    state.linksCity,
    state.getData,
    state.setLinks,
  ]);
  const hasStoreLinks =
    linksCity === cityName &&
    Boolean(storeLinks && Object.keys(storeLinks).length);
  const hasPropLinks = Boolean(links && Object.keys(links).length);

  useEffect(() => {
    if (hasPropLinks && links) {
      setLinks(links, cityName);
    } else if (!hasStoreLinks && cityName) {
      getData('contacts', cityName);
    }
  }, [cityName, getData, hasPropLinks, hasStoreLinks, links, setLinks]);

  useEffect(() => {
    setWithCookie(!getLocalStorageItem('setCookie')?.length);
  }, []);

  function acceptCookie() {
    setLocalStorageItem('setCookie', 'true');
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
      {withCookie && (
        <FooterCookie cityName={cityName} onAccept={acceptCookie} />
      )}
    </>
  );
});
