import type {
  AddressSuggestion,
  ContactsData,
} from '@/storefront/entities/contacts/model/contacts';
import type { SiteCity, SitePageProps } from '@/site/shared/model/siteTypes';
import { useRouter } from 'next/router';
import Meta from '@/site/shared/ui/Meta';
import { api, apiAddress } from '@/site/shared/api/client';
import { useHeaderStoreNew } from '@/site/entities/session';
import { reachGoal } from '@/site/shared/analytics/metrika';
import {
  buildStreetAddress,
  getDeliveryCoordinates,
} from '@/site/shared/lib/streetAddress';
import { isSupportedCity } from '@/site/shared/lib/cityCart';
import { switchCity } from '@/site/features/city/model/switchCity';
import { ContactsContent } from '@/storefront/pages/contacts/ui/ContactsContent';

async function suggestAddress(
  city: SiteCity | undefined,
  query: string
): Promise<AddressSuggestion[]> {
  if (!city?.name) return [];
  const response = await apiAddress(city.name, query);
  if (!response || response.st === false)
    throw new Error('Подсказки недоступны');

  return (response.results ?? []).map((item) => {
    const { street, home } = buildStreetAddress(
      item.address?.component ?? [],
      city.name
    );
    const name = item.title?.text ?? '';
    return {
      name,
      title: item.subtitle?.text ?? '',
      resolve:
        street && home
          ? async () => {
              const data = await api('profile', {
                type: 'check_street',
                city_id: city.id || city.link,
                street,
                home,
                pd: '',
              });
              const address = Array.isArray(data?.addrs)
                ? data.addrs[0]
                : data?.addrs;
              const coord = getDeliveryCoordinates({ xy: address?.xy });
              return coord
                ? { addr: name, coord }
                : data?.text || 'Адрес не найден, или указан не точно';
            }
          : undefined,
    };
  });
}

function locate() {
  return new Promise<number[]>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.latitude, coords.longitude]),
      reject,
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}

export default function ContactsPage({
  page,
  city,
  cities,
  locations,
}: SitePageProps & {
  cities: SiteCity[];
  locations?: ContactsData;
}) {
  const router = useRouter();
  const available = (Array.isArray(cities) ? cities : []).filter(
    (item) => item?.name && isSupportedCity(item.link)
  );
  const current = available.find((item) => item.link === city);
  const cityName = current?.name ?? city;

  return (
    <Meta title={page?.title ?? ''} description={page?.description ?? ''}>
      <ContactsContent
        city={cityName}
        title={page?.page_h?.trim() || 'Контакты'}
        cities={available.map((item) => item.name)}
        center={locations?.center ?? []}
        cafes={locations?.points ?? []}
        onlineMap
        suggest={(value) => suggestAddress(current, value)}
        locate={locate}
        onLocationError={() =>
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              'Не удалось определить местоположение. Проверьте доступ к геопозиции.'
            )
        }
        onCityChange={(name) =>
          switchCity(
            available.find((item) => item.name === name),
            router
          )
        }
        onCall={() => reachGoal('call_from_site', { city: cityName }, city)}
        onRetry={
          locations
            ? undefined
            : () => router.replace(router.asPath, undefined, { scroll: false })
        }
      />
    </Meta>
  );
}
