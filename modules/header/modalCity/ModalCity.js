import { useRouter } from 'next/router';
import Cookies from 'js-cookie';
import { useCitiesStore, useHeaderStoreNew } from '@/components/store';
import { CityDialogContent } from '@stories/features/city/ui/CityDialogContent';
import { setLocalStorageItem } from '@/utils/browserStorage';
import { switchCity } from '@/utils/switchCity';

export default function ModalCity({ city, cities }) {
  const router = useRouter();
  const savedCities = useCitiesStore((state) => state.thisCityList);
  const savedCity = useCitiesStore((state) => state.thisCityRu);
  const options = cities?.length ? cities : savedCities;
  const currentCity = city || savedCity;
  const [open, list, setOpen, setList] = useHeaderStoreNew((state) => [
    state.openCityModal, state.openCityModalList, state.setActiveModalCity, state.setActiveModalCityList,
  ]);

  if ((!open && !list) || !options?.length) return null;

  async function selectCity(name) {
    const selected = options.find((item) => item.name === name);
    if (!selected?.link) return false;
    if (name !== currentCity) return switchCity(selected, router);

    setLocalStorageItem('setCity', JSON.stringify(selected));
    Cookies.set('city', selected.link, { expires: 365, path: '/', sameSite: 'Lax' });
    return true;
  }

  return (
    <CityDialogContent
      city={currentCity}
      cities={options.map((item) => item.name)}
      startWithList={list}
      onOpenList={() => { setList(true); setOpen(false); }}
      onCityChange={selectCity}
      onClose={() => { setList(false); setOpen(false); }}
    />
  );
}
