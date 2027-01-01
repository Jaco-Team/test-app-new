import {
  cities,
  CitySelectionContent,
} from '@/storefront/pages/city-selection/ui/CitySelectionContent';
import { useRouter } from 'next/router';
import { useEffect, useRef, useState } from 'react';

import Cookies from 'js-cookie';

import Meta from '@/site/shared/ui/Meta';
import StructuredData from '@/site/shared/ui/StructuredData';
import { roboto } from '@/storefront/shared/ui/Font';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import { reachGoalMain } from '@/site/shared/analytics/metrika';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';

const FALLBACK_PAGE = {
  title: 'Жако — доставка роллов и пиццы в Самаре и Тольятти',
  description:
    'Жако — доставка роллов и пиццы в Самаре и Тольятти. Выберите город, чтобы открыть актуальное меню, узнать условия доставки и посмотреть акции.',
};

type CityOption = Parameters<
  React.ComponentProps<typeof CitySelectionContent>['onSelect']
>[0];
type StartPage = Partial<typeof FALLBACK_PAGE> & {
  page_h?: string;
  content?: string;
};

const getPageField = (
  page: StartPage | null,
  field: keyof typeof FALLBACK_PAGE
) => {
  const value = String(page?.[field] ?? '').trim();

  return value || FALLBACK_PAGE[field];
};

const saveCity = (city: CityOption) => {
  setLocalStorageItem(
    'setCity',
    JSON.stringify({ name: city.name, link: city.link })
  );
  try {
    Cookies.set('city', city.link, {
      expires: 365,
      path: '/',
      sameSite: 'Lax',
    });
  } catch {
    // Запрет cookie не должен мешать переходу в меню.
  }
};

const getSavedCity = () => {
  const savedCity = getLocalStorageJson('setCity');
  const localCity = cities.find((city) => city.link === savedCity?.link);
  if (localCity) return localCity;

  try {
    return cities.find((city) => city.link === Cookies.get('city'));
  } catch {
    return undefined;
  }
};

export default function CitySelectionPage({
  page,
  initialSearch = '',
  schema,
}: {
  page: StartPage | null;
  initialSearch?: string;
  schema?: unknown;
}) {
  const { isReady, replace } = useRouter();
  const redirectAttemptedRef = useRef(false);
  const hydrated = useHydrated();
  const [accepted, setAccepted] = useState(false);
  const showCookieNotice =
    hydrated && !accepted && !getLocalStorageItem('setCookie');
  // Не пересобираем query, чтобы сохранить кодирование, регистр и повторения.
  const urlSuffix =
    hydrated && isReady
      ? window.location.search + window.location.hash
      : initialSearch;
  const title = getPageField(page, 'title');
  const description = getPageField(page, 'description');

  useEffect(() => {
    if (!hydrated || !isReady || redirectAttemptedRef.current) return;
    redirectAttemptedRef.current = true;

    const savedCity = getSavedCity();
    if (!savedCity) return;

    saveCity(savedCity);
    const redirect = async () => {
      try {
        await replace(`${savedCity.href}${urlSuffix}`);
      } catch {
        // При ошибке навигации остаются доступными ссылки выбора города.
      }
    };
    void redirect();
  }, [hydrated, isReady, urlSuffix, replace]);

  const acceptCookies = () => {
    setLocalStorageItem('setCookie', 'true');
    setAccepted(true);
  };

  const selectCity = (city: CityOption) => {
    reachGoalMain(city.goal);
    saveCity(city);
  };

  return (
    <>
      <Meta title={title} description={description} canonicalPath="/" />
      <StructuredData data={schema} />

      <CitySelectionContent
        page={page ?? undefined}
        urlSuffix={urlSuffix}
        fontClassName={roboto.variable}
        showCookieNotice={showCookieNotice}
        onAccept={acceptCookies}
        onSelect={selectCity}
      />
    </>
  );
}
