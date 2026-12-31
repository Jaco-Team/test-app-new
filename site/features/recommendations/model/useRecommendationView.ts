import type {
  Product,
  RecommendationResult,
} from '@/site/entities/session/model/contracts';
import { useEffect, useRef } from 'react';
import { getRecommendationExperiment } from '@/site/shared/lib/recommendations';
import { getExtraItemId } from '@/site/shared/lib/cartExtras';
import { trackUmami } from '@/site/shared/analytics/umami';

// Одна выдача может снова смонтироваться после закрытия блюда или корзины.
const viewedLists = new Set<string>();
const viewedSlots = new Set<string>();

export interface RecommendationView {
  recUuid?: string;
  surface: 'cart_upsell' | 'item_page';
  recommendations: Product[];
  limit: number;
  cartExperiment?: RecommendationResult['cart_experiment'];
}

export default function useRecommendationView({
  recUuid,
  surface,
  recommendations,
  limit,
  cartExperiment,
}: RecommendationView) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const key = `${surface}:${recUuid}`;
    if (!list || !recUuid || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const cards = Array.from(list.children);
    const slot =
      cartExperiment &&
      cards[
        recommendations.findIndex(
          (item) => getExtraItemId(item) === cartExperiment.item_id
        )
      ];
    const needsSlotView = () => slot && !viewedSlots.has(key);
    if (viewedLists.has(key) && !needsSlotView()) return;

    function track(name: string, card: Element) {
      const index = cards.indexOf(card);
      trackUmami(name, {
        ...(surface === 'cart_upsell'
          ? cartExperiment
          : getRecommendationExperiment()),
        surface,
        rec_uuid: recUuid,
        item_id: recommendations[index]?.item_id ?? recommendations[index]?.id,
        position: cartExperiment
          ? (recommendations[index]?.issued_position ?? index + 1)
          : index + 1,
      });
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (document.visibilityState !== 'visible') return;
        const visible = entries.filter(
          (entry) => entry.isIntersecting && entry.intersectionRatio > 0
        );
        if (!viewedLists.has(key) && visible.length) {
          viewedLists.add(key);
          track('recommendation_view', visible[0].target);
        }
        if (
          slot &&
          needsSlotView() &&
          visible.some((entry) => entry.target === slot)
        ) {
          viewedSlots.add(key);
          track('recommendation_slot_view', slot);
        }
        if (viewedLists.has(key) && !needsSlotView()) observer.disconnect();
      },
      { threshold: [0, 0.001] }
    );

    function observeWhileVisible() {
      observer.disconnect();
      if (document.visibilityState !== 'visible') return;
      if (!viewedLists.has(key))
        cards.forEach((card) => observer.observe(card));
      else if (slot && needsSlotView()) observer.observe(slot);
    }

    observeWhileVisible();
    document.addEventListener('visibilitychange', observeWhileVisible);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', observeWhileVisible);
    };
  }, [recUuid, surface, recommendations, limit, cartExperiment]);

  return listRef;
}
