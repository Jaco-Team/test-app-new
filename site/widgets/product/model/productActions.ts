import type { Product } from '@/site/entities/session/model/contracts';
import { useCartStore, useCitiesStore } from '@/site/entities/session';
import { getExtraCount } from '@/site/shared/lib/cartExtras';
import { reachGoalSplit } from '@/site/shared/analytics/metrika';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';

export function trackProductGoal(item: Product, goal: string, view: string) {
  const data = {
    city: useCitiesStore.getState().thisCityRu,
    tovar: item.name,
    category: item.cat_name,
  };
  const platform = window.matchMedia(`(max-width: ${BREAKPOINTS.mobileMax}px)`)
    .matches
    ? 'mobile'
    : 'pc';
  reachGoalSplit(goal, { ...data, platform, view }, data);
}

export function changeProductQuantity(
  item: Product,
  add: boolean,
  view: string
) {
  if (item.id == null) return;
  const { items, plus, minus } = useCartStore.getState();
  const id = Number(item.id);
  const previous = getExtraCount(items, id);
  if (add) plus(item.id, item.cat_id);
  else minus(item.id);
  // Ограничение количества и проверка приборов выполняются в store.
  if (getExtraCount(useCartStore.getState().items, id) === previous) return;

  trackProductGoal(item, add ? 'add_to_cart' : 'remove_from_cart', view);
  const product = {
    id: item.id,
    name: item.name,
    category: item.cat_name,
    quantity: 1,
    position: 1,
    ...(add ? { price: item.price } : {}),
  };
  window.ymDataLayer?.push({
    ecommerce: {
      currencyCode: 'RUB',
      [add ? 'add' : 'remove']: { products: [product] },
    },
  });
}
