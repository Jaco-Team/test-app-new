import type { NextRouter } from 'next/router';
import Cookies from 'js-cookie';

import { api } from '@/site/shared/api/client';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
} from '@/site/entities/session';
import {
  getLocalStorageItem,
  removeLocalStorageItem,
  setLocalStorageItem,
} from '@/site/shared/lib/browserStorage';
import {
  buildCityDestination,
  hasCartCatalog,
  isSupportedCity,
} from '@/site/shared/lib/cityCart';

let activeSwitch: Promise<boolean> | null = null;

// Пока город переключается, кука уже новая, а страница ещё старая:
// проверка сохранённого города в шапке в этот момент не должна вмешиваться.
export function isCitySwitchActive() {
  return activeSwitch !== null;
}

function restoreStorage(key: string, value: string | null) {
  if (value == null) removeLocalStorageItem(key);
  else setLocalStorageItem(key, value);
}

function unavailableMessage(
  items: { id?: string | number; item_id?: string | number; name?: string }[],
  cityName: string
) {
  const names = items.map(
    (item) => item?.name || `Товар №${item?.item_id ?? item?.id}`
  );
  return `В меню города ${cityName} нет: ${names.join(', ')}. Эти товары удалены из корзины.`;
}

export function switchCity(
  city: { link?: string; name?: string } | undefined,
  router: Pick<NextRouter, 'isReady' | 'asPath' | 'replace'>
) {
  const link = city?.link;
  if (!link || !isSupportedCity(link) || !router?.isReady) {
    return Promise.resolve(false);
  }

  if (activeSwitch) return activeSwitch;

  const header = useHeaderStoreNew.getState();
  const cities = useCitiesStore.getState();
  if (cities.thisCity === link) return Promise.resolve(true);

  activeSwitch = (async () => {
    header.showLoad(true);

    try {
      const catalog = await api('home', {
        type: 'get_page_info',
        city_id: link,
        page: 'menu',
      });

      if (!catalog?.page || !hasCartCatalog(catalog)) {
        throw new Error('Каталог выбранного города недоступен');
      }

      const target = buildCityDestination(router.asPath, link, catalog);
      const previousCity = getLocalStorageItem('setCity');
      const previousCart = getLocalStorageItem('setCart');
      const previousCookie = Cookies.get('city');
      const previousCityState = useCitiesStore.getState();
      const previousCartState = useCartStore.getState();
      let committed = false;

      try {
        const cityList =
          Array.isArray(catalog.cities) && catalog.cities.length
            ? catalog.cities
            : previousCityState.thisCityList;
        useCitiesStore.setState({
          thisCity: link,
          thisCityRu: city.name,
          thisCityList: cityList,
        });
        setLocalStorageItem('setCity', JSON.stringify(city));
        Cookies.set('city', link, {
          expires: 365,
          path: '/',
          sameSite: 'Lax',
        });

        const removed = useCartStore
          .getState()
          .applyCityCatalog({ ...catalog, all_items: catalog.all_items });
        const navigated = await router.replace(target, undefined, {
          shallow: false,
        });
        if (!navigated)
          throw new Error('Переход в выбранный город не завершился');
        committed = true;

        if (previousCartState.global_checkout) {
          try {
            previousCartState.global_checkout.destroy?.();
          } catch {}
        }

        if (removed.length) {
          useHeaderStoreNew
            .getState()
            .setActiveModalAlert(
              true,
              unavailableMessage(removed, city.name ?? link),
              false
            );
        }

        return true;
      } finally {
        if (!committed) {
          restoreStorage('setCity', previousCity);
          restoreStorage('setCart', previousCart);
          if (previousCookie == null) Cookies.remove('city', { path: '/' });
          else
            Cookies.set('city', previousCookie, {
              expires: 365,
              path: '/',
              sameSite: 'Lax',
            });
          useCitiesStore.setState(previousCityState);
          useCartStore.setState(previousCartState);
        }
      }
    } catch {
      useHeaderStoreNew
        .getState()
        .setActiveModalAlert(
          true,
          'Не удалось переключить город. Корзина не изменилась, попробуйте ещё раз.',
          false
        );
      return false;
    } finally {
      useHeaderStoreNew.getState().showLoad(false);
      activeSwitch = null;
    }
  })();

  return activeSwitch;
}
