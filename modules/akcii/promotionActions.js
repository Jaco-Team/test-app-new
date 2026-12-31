import { useCartStore, useCitiesStore, useHeaderStoreNew } from '@/components/store';
import { reachGoal, reachGoalSplit } from '@/utils/metrika';

function trackActivation(title, source) {
  reachGoal('active_actia_all', { akcia_name: title });
  reachGoal(source === 'home' ? 'active_actia_home' : 'active_actia_akcii', { akcia_name: title });
}

export function changePromotionQuantity({ item, add, code, city, title, source, mobile }) {
  const { getInfoPromo, plus, minus } = useCartStore.getState();
  if (code) getInfoPromo(code, city);
  if (add) plus(item.id, item.cat_id);
  else minus(item.id);

  const data = { city: useCitiesStore.getState().thisCityRu, tovar: item.name, category: item.cat_name };
  reachGoalSplit(add ? 'add_to_cart' : 'remove_from_cart', {
    ...data, platform: mobile ? 'mobile' : 'pc', view: source === 'home' ? 'Баннер' : 'Акция',
  }, data);
  const product = { id: item.id, name: item.name, category: item.cat_name, quantity: 1, position: 1 };
  if (add) product.price = item.price;
  window.ymDataLayer?.push({
    ecommerce: { currencyCode: 'RUB', [add ? 'add' : 'remove']: { products: [product] } },
  });
  if (add) trackActivation(title, source);
}

export async function applyPromotionCode(code, city, title, source) {
  trackActivation(title, source);
  const result = await useCartStore.getState().getInfoPromo(code, city);
  const success = result.st !== false;
  useHeaderStoreNew.getState().setActiveModalAlert(true, success ? 'Промокод активирован' : result.text, success);
  return success;
}
