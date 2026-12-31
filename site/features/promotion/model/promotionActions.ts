import type { Id, Product } from '@/site/entities/session/model/contracts';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
} from '@/site/entities/session';
import { reachGoal, reachGoalSplit } from '@/site/shared/analytics/metrika';
import { getExtraCount } from '@/site/shared/lib/cartExtras';

type Source = 'home' | 'akcii';
interface PromotionChange {
  item: Pick<Product, 'id' | 'cat_id' | 'cat_name' | 'name'> & { price?: Id };
  add: boolean;
  code?: string;
  city: Id;
  title: string;
  source: Source;
  mobile: boolean;
}

function trackActivation(title: string, source: Source) {
  reachGoal('active_actia_all', { akcia_name: title });
  reachGoal(source === 'home' ? 'active_actia_home' : 'active_actia_akcii', {
    akcia_name: title,
  });
}

export function changePromotionQuantity({
  item,
  add,
  code,
  city,
  title,
  source,
  mobile,
}: PromotionChange) {
  if (item.id == null) return;
  const { getInfoPromo, plus, minus } = useCartStore.getState();
  if (code) getInfoPromo(code, city);
  const previous = getExtraCount(
    useCartStore.getState().items,
    Number(item.id)
  );
  if (add) plus(item.id, item.cat_id);
  else minus(item.id);
  if (
    getExtraCount(useCartStore.getState().items, Number(item.id)) === previous
  )
    return;

  const data = {
    city: useCitiesStore.getState().thisCityRu,
    tovar: item.name,
    category: item.cat_name,
  };
  reachGoalSplit(
    add ? 'add_to_cart' : 'remove_from_cart',
    {
      ...data,
      platform: mobile ? 'mobile' : 'pc',
      view: source === 'home' ? 'Баннер' : 'Акция',
    },
    data
  );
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
  if (add) trackActivation(title, source);
}

export async function applyPromotionCode(
  code: string,
  city: Id,
  title: string,
  source: Source
) {
  trackActivation(title, source);
  const result = await useCartStore.getState().getInfoPromo(code, city);
  if (result.reason === 'stale') return false;
  const success = result.st !== false;
  useHeaderStoreNew
    .getState()
    .setActiveModalAlert(
      true,
      success ? 'Промокод активирован' : result.text,
      success
    );
  return success;
}
