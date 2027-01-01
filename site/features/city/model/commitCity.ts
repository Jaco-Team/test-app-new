import { useCitiesStore } from '@/site/entities/session';
import type { City } from '@/site/entities/session/types';

// Маршрут и ручной выбор города меняют состояние одинаково. Для подписчиков
// код города, название и список городов принадлежат одной версии страницы.
export function commitCity(link: string, cities: City[], name?: string) {
  const previous = useCitiesStore.getState().thisCity;
  const changed = previous !== link;
  if (changed) {
    useCitiesStore.setState({
      thisCity: link,
      thisCityRu:
        name ?? cities.find((item) => item?.link === link)?.name ?? '',
      thisCityList: cities,
    });
  }
  // Подписка на переход выполняется синхронно и не сбрасывает первый вход.
  return { changed, checkoutReset: changed && Boolean(previous) };
}
