import { cities, CitySelectionContent } from '@stories/pages/city-selection/ui/CitySelectionContent';
import { useRouter } from 'next/router';
import { useEffect, useRef, useState } from 'react';

import Cookies from 'js-cookie';

import { api } from '@/components/api';
import Meta from '@/components/meta';
import StructuredData from '@/components/structuredData';
import {
  organizationSchema,
  schemaGraph,
  websiteSchema,
} from '@/utils/structuredData';
import { roboto } from '@/ui/Font';
import {
  getLocalStorageItem,
  getLocalStorageJson,
  setLocalStorageItem,
} from '@/utils/browserStorage';
import { reachGoalMain } from '@/utils/metrika';

const FALLBACK_PAGE = {
  title: 'Жако — доставка роллов и пиццы в Самаре и Тольятти',
  description:
    'Жако — доставка роллов и пиццы в Самаре и Тольятти. Выберите город, чтобы открыть актуальное меню, узнать условия доставки и посмотреть акции.',
};

const getPageField = (page, field) => {
  const value = String(page?.[field] ?? '').trim();

  return value || FALLBACK_PAGE[field];
};

const saveCity = (city) => {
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
}) {
  const router = useRouter();
  const redirectAttemptedRef = useRef(false);
  const [urlSuffix, setUrlSuffix] = useState(initialSearch);
  const [showCookieNotice, setShowCookieNotice] = useState(false);
  const title = getPageField(page, 'title');
  const description = getPageField(page, 'description');

  useEffect(() => {
    setShowCookieNotice(!getLocalStorageItem('setCookie'));
  }, []);

  useEffect(() => {
    if (!router.isReady) return;

    // Не пересобираем query: сохраняем кодирование, регистр и повторения.
    const suffix = window.location.search + window.location.hash;
    setUrlSuffix(suffix);
    if (redirectAttemptedRef.current) return;
    redirectAttemptedRef.current = true;

    const savedCity = getSavedCity();
    if (!savedCity) return;

    saveCity(savedCity);
    const redirect = async () => {
      try {
        await router.replace(`${savedCity.href}${suffix}`);
      } catch {
        // При ошибке навигации остаются доступными ссылки выбора города.
      }
    };
    void redirect();
  }, [router.isReady, router.asPath, router.replace]);

  const acceptCookies = () => {
    setLocalStorageItem('setCookie', true);
    setShowCookieNotice(false);
  };

  const selectCity = (city) => {
    reachGoalMain(city.goal);
    saveCity(city);
  };

  return (
    <>
      <Meta title={title} description={description} canonicalPath="/" />
      <StructuredData data={schema} />

      <CitySelectionContent
        page={page}
        urlSuffix={urlSuffix}
        fontClassName={roboto.variable}
        showCookieNotice={showCookieNotice}
        onAccept={acceptCookies}
        onSelect={selectCity}
      />
    </>
  );
}

export async function getServerSideProps({ res, resolvedUrl = '/' }) {
  const queryStart = resolvedUrl.indexOf('?');
  const initialSearch = queryStart === -1 ? '' : resolvedUrl.slice(queryStart);
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=60, stale-while-revalidate=60'
  );

  const [data, footer] = await Promise.all([
    api('home', { type: 'get_page_info', city_id: -1, page: '/' }),
    api('contacts', {
      type: 'get_page_info',
      city_id: 'togliatti',
      page: 'info',
    }),
  ]);
  const page = data?.page && typeof data.page === 'object' ? data.page : null;

  return {
    props: {
      page,
      initialSearch,
      schema: schemaGraph(
        organizationSchema(footer?.page, page),
        websiteSchema(page)
      ),
    },
  };
}
