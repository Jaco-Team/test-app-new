import type { SiteCity } from '@/site/shared/model/siteTypes';
import { useRouter } from 'next/router';
import Cookies from 'js-cookie';
import { useCitiesStore, useHeaderStoreNew } from '@/site/entities/session';
import { CityDialogContent } from '@/storefront/features/city/ui/CityDialogContent';
import { setLocalStorageItem } from '@/site/shared/lib/browserStorage';
import { switchCity } from '@/site/features/city/model/switchCity';

export default function ModalCity({
  city,
  cities,
}: {
  city?: string;
  cities?: SiteCity[];
}) {
  const router = useRouter();
  const savedCities = useCitiesStore((state) => state.thisCityList);
  const savedCity = useCitiesStore((state) => state.thisCityRu);
  const options = cities?.length ? cities : savedCities;
  const currentCity = city || savedCity;
  const [open, list, setOpen, setList] = useHeaderStoreNew((state) => [
    state.openCityModal,
    state.openCityModalList,
    state.setActiveModalCity,
    state.setActiveModalCityList,
  ]);

  if ((!open && !list) || !options?.length) return null;

  async function selectCity(name: string) {
    const selected = options.find((item) => item.name === name);
    if (!selected?.link) return false;
    if (name !== currentCity) return switchCity(selected, router);

    setLocalStorageItem('setCity', JSON.stringify(selected));
    Cookies.set('city', selected.link, {
      expires: 365,
      path: '/',
      sameSite: 'Lax',
    });
    return true;
  }

  return (
    <CityDialogContent
      city={currentCity}
      cities={options.flatMap((item) =>
        item.name && item.link ? [item.name] : []
      )}
      startWithList={list}
      onOpenList={() => {
        setList(true);
        setOpen(false);
      }}
      onCityChange={selectCity}
      onClose={() => {
        setList(false);
        setOpen(false);
      }}
    />
  );
}
