import { useRouter } from 'next/router';
import Meta from '@/components/meta';
import { api, apiAddress } from '@/components/api';
import { useHeaderStoreNew } from '@/components/store';
import { reachGoal } from '@/utils/metrika';
import { buildStreetAddress, getDeliveryCoordinates } from '@/utils/streetAddress';
import { isSupportedCity } from '@/utils/cityCart';
import { switchCity } from '@/utils/switchCity';
import { ContactsContent } from '@stories/pages/contacts/ui/ContactsContent';

async function suggestAddress(city, query) {
  if (!city?.name) return [];
  const response = await apiAddress(city.name, query);
  if (!response || response.st === false) throw new Error('Подсказки недоступны');

  return (response.results ?? []).map((item) => {
    const { street, home } = buildStreetAddress(item.address?.component, city.name);
    const name = item.title?.text ?? '';
    return {
      name,
      title: item.subtitle?.text ?? '',
      resolve: street && home ? async () => {
        const data = await api('profile', {
          type: 'check_street', city_id: city.id || city.link, street, home, pd: '',
        });
        const address = Array.isArray(data?.addrs) ? data.addrs[0] : data?.addrs;
        const coord = getDeliveryCoordinates(address);
        return coord ? { addr: name, coord } : data?.text || 'Адрес не найден, или указан не точно';
      } : undefined,
    };
  });
}

function locate() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.latitude, coords.longitude]),
      reject,
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}

export default function ContactsPage({ page, city, cities, locations }) {
  const router = useRouter();
  const available = (Array.isArray(cities) ? cities : []).filter(item =>
    item?.name && isSupportedCity(item.link)
  );
  const current = available.find(item => item.link === city);
  const cityName = current?.name ?? city;

  return (
    <Meta title={page?.title ?? ''} description={page?.description ?? ''}>
      <ContactsContent
        city={cityName}
        title={page?.page_h?.trim() || 'Контакты'}
        cities={available.map(item => item.name)}
        center={locations?.center ?? []}
        cafes={locations?.points ?? []}
        onlineMap
        suggest={value => suggestAddress(current, value)}
        locate={locate}
        onLocationError={() => useHeaderStoreNew.getState().setActiveModalAlert(
          true, 'Не удалось определить местоположение. Проверьте доступ к геопозиции.'
        )}
        onCityChange={name => switchCity(available.find(item => item.name === name), router)}
        onCall={() => reachGoal('call_from_site', { city: cityName }, cityName)}
        onRetry={locations ? undefined : () => router.replace(router.asPath, undefined, { scroll: false })}
      />
    </Meta>
  );
}
