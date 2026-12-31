import type {
  Product,
  RecommendationResult,
} from '@/site/entities/session/model/contracts';
import { useEffect, useRef, useState } from 'react';
import { useCartStore } from '@/site/entities/session';
import { getExtraCount, getExtraItemId } from '@/site/shared/lib/cartExtras';
import {
  getCartRecommendationMode,
  getRecommendationLimit,
  selectRecommendationPointId,
} from '@/site/shared/lib/recommendations';
import { getVisitIds } from '@/site/shared/analytics/umami';
import RecommendationMobileList from './recommendationMobileList';

interface CartRecommendationsProps {
  city: string;
  onOpen: (item: Product) => void;
  className?: string;
}

export default function CartRecommendations({
  city,
  onOpen,
  className,
}: CartRecommendationsProps) {
  const [pointId, hasItems] = useCartStore((state) => [
    selectRecommendationPointId(state),
    state.items.some((item) => Number(item.count) > 0),
  ]);
  const mode = getCartRecommendationMode();
  if (!city || !hasItems || mode === 'off') return null;

  // При смене мобильного брейкпоинта сама корзина переключается между страницей и боковой панелью.
  const limit = getRecommendationLimit();
  const vid = mode === 'experiment' ? getVisitIds().vid : null;
  return (
    <CartRecommendationList
      key={JSON.stringify([city, pointId, limit, mode, vid])}
      city={city}
      limit={limit}
      onOpen={onOpen}
      className={className}
    />
  );
}

function CartRecommendationList({
  city,
  limit,
  onOpen,
  className,
}: CartRecommendationsProps & { limit: number }) {
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const request = useRef<Promise<RecommendationResult>>(null);
  const [load, add, minus, track, items, maxCount, catalog] = useCartStore(
    (state) => [
      state.getCartRecommendations,
      state.addRecommendationToCart,
      state.minus,
      state.trackRecommendationAction,
      state.items,
      state.check_max_count,
      state.allItems,
    ]
  );

  useEffect(() => {
    let active = true;
    // Повторный запуск эффекта в StrictMode делит один запрос этого открытия.
    request.current ??= load(city, limit);
    request.current.then((response) => {
      if (active) setResult(response);
    });
    return () => {
      active = false;
    };
  }, [load, city, limit]);

  if (!result?.recommendations.length) return null;
  const context = {
    city,
    recUuid: result.rec_uuid,
    surface: 'cart_upsell',
    ...(result.cart_experiment && { cartExperiment: result.cart_experiment }),
  };
  const list = (
    <RecommendationMobileList
      recommendations={result.recommendations}
      catalog={catalog}
      recUuid={result.rec_uuid}
      cartExperiment={result.cart_experiment}
      limit={limit}
      title="Подобрали для вас"
      variant="cart"
      getCount={(item) => getExtraCount(items, getExtraItemId(item))}
      getLimit={(item) => maxCount(getExtraItemId(item))}
      onRemove={(item) => minus(getExtraItemId(item))}
      onAdd={(item, _event, position) =>
        add(item, { ...context, position: item.issued_position ?? position })
      }
      onOpen={(item, _event, position) => {
        track({
          ...context,
          itemId: getExtraItemId(item),
          action: 'opened',
          position: item.issued_position ?? position,
        });
        onOpen(item);
      }}
    />
  );
  return className ? <div className={className}>{list}</div> : list;
}
