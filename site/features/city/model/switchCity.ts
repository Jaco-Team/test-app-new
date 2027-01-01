import type { NextRouter } from 'next/router';
import Cookies from 'js-cookie';
import { commitCity } from './commitCity';

import { api } from '@/site/shared/api/client';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
} from '@/site/entities/session';
import { setLocalStorageItem } from '@/site/shared/lib/browserStorage';
import {
  buildCityDestination,
  hasCartCatalog,
  isSupportedCity,
} from '@/site/shared/lib/cityCart';

let activeSwitch: Promise<boolean> | null = null;
let navigatingTo: string | null = null;

// Эффект новой страницы может отработать до завершения router.replace.
// В этом случае её каталог и город установит сам switchCity.
export function isCitySwitchActive(city?: string) {
  return city ? navigatingTo === city : activeSwitch !== null;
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
      if (useCitiesStore.getState() !== cities) return false;
      navigatingTo = link;
      const navigated = await router.replace(target, undefined, {
        shallow: false,
      });
      if (!navigated)
        throw new Error('Переход в выбранный город не завершился');

      // Сравниваем снимок, поскольку после перехода туда и обратно код города совпадёт.
      if (useCitiesStore.getState() !== cities) return false;
      const { checkoutReset } = commitCity(
        link,
        Array.isArray(catalog.cities) && catalog.cities.length
          ? catalog.cities
          : cities.thisCityList,
        city.name
      );
      setLocalStorageItem('setCity', JSON.stringify(city));
      Cookies.set('city', link, {
        expires: 365,
        path: '/',
        sameSite: 'Lax',
      });
      const removed = useCartStore.getState().applyCityCatalog(catalog, {
        checkoutReset,
      });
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
      navigatingTo = null;
      useHeaderStoreNew.getState().showLoad(false);
      activeSwitch = null;
    }
  })();

  return activeSwitch;
}
