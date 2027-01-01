import { memo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Link as ScrollLink } from 'react-scroll';

import {
  winterLogoSrc,
  winterPreviewPath,
  winterThemeEnabled,
} from '@/storefront/shared/ui/winter/winterTheme';
import { SvgLogo } from '@/storefront/shared/ui/icons/header';

export default memo(function HeaderLogo({
  city,
  activePage,
  mobile = false,
}: {
  city: string;
  activePage?: string;
  mobile?: boolean;
}) {
  const { pathname } = useRouter();
  const className = mobile ? undefined : 'logoHeaderPC';
  const logo =
    winterThemeEnabled || pathname === winterPreviewPath ? (
      <svg
        viewBox="305 103 280 72"
        width="100%"
        height="100%"
        overflow="visible"
        role="img"
        aria-label="Жако"
      >
        {/* Края знака и базовая линия букв совпадают с обычным логотипом. */}
        <image
          href={winterLogoSrc}
          x="306.39"
          y="92.19"
          width="265.54"
          height="76.58"
        />
      </svg>
    ) : (
      <SvgLogo />
    );

  if (activePage === 'home') {
    return (
      <ScrollLink
        className={className}
        href={'/' + city}
        aria-label="Жако — к началу страницы"
        to={mobile ? 'BannerMobile' : 'BannerPC'}
        isDynamic
        smooth={false}
        offset={-200}
      >
        {logo}
      </ScrollLink>
    );
  }

  return (
    <Link
      href={'/' + city}
      className={className}
      aria-label="Жако — на главную"
    >
      {logo}
    </Link>
  );
});
