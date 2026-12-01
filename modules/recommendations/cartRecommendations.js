import { useEffect, useRef, useState } from 'react';
import { useCartStore } from '@/components/store';
import { getExtraCount, getExtraItemId } from '@/utils/cartExtras';
import { getRecommendationExperiment, getRecommendationLimit, isRecommendationsEnabled, selectRecommendationPointId } from '@/utils/recommendations';
import RecommendationMobileList from './recommendationMobileList';

export default function CartRecommendations({ city, onOpen, className }) {
  const [pointId, hasItems] = useCartStore(state => [
    selectRecommendationPointId(state),
    state.items.some(item => Number(item.count) > 0),
  ]);
  if (!city || !hasItems || !isRecommendationsEnabled()) return null;

  // При смене мобильного брейкпоинта сама корзина переключается между страницей и боковой панелью.
  const limit = getRecommendationLimit();
  const variant = getRecommendationExperiment()?.variant;
  return <CartRecommendationList
    key={JSON.stringify([city, pointId, limit, variant])}
    city={city}
    limit={limit}
    onOpen={onOpen}
    className={className}
  />;
}

function CartRecommendationList({ city, limit, onOpen, className }) {
  const [result, setResult] = useState(null);
  const request = useRef(null);
  const [load, add, minus, track, items] = useCartStore(state => [
    state.getCartRecommendations, state.addRecommendationToCart, state.minus,
    state.trackRecommendationAction, state.items,
  ]);

  useEffect(() => {
    let active = true;
    // Повторный запуск эффекта в StrictMode делит один запрос этого открытия.
    request.current ??= load(city, limit);
    request.current.then(response => {
      if (active) setResult(response);
    });
    return () => { active = false; };
  }, [load, city, limit]);

  if (!result?.recommendations.length) return null;
  const context = { city, recUuid: result.rec_uuid, surface: 'cart_upsell' };
  const list = <RecommendationMobileList
    recommendations={result.recommendations}
    recUuid={result.rec_uuid}
    limit={limit}
    title="Подобрали для вас"
    variant="cart"
    getCount={item => getExtraCount(items, getExtraItemId(item))}
    onRemove={item => minus(getExtraItemId(item))}
    onAdd={(item, event, position) => add(item, { ...context, position })}
    onOpen={(item, event, position) => {
      track({ ...context, itemId: getExtraItemId(item), action: 'opened', position });
      onOpen(item);
    }}
  />;
  return className ? <div className={className}>{list}</div> : list;
}
