import { useEffect, useRef } from 'react';
import { getRecommendationExperiment } from '@/utils/recommendations';
import { trackUmami } from '@/utils/umami';

// Одна выдача может снова смонтироваться после закрытия блюда или корзины.
const viewedLists = new Set();

export default function useRecommendationView({ recUuid, surface, recommendations, limit }) {
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    const key = `${surface}:${recUuid}`;
    if (!list || !recUuid || viewedLists.has(key) || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const cards = Array.from(list.children);
    const observer = new IntersectionObserver(entries => {
      if (document.visibilityState !== 'visible' || viewedLists.has(key)) return;

      const visible = entries.find(entry => entry.isIntersecting && entry.intersectionRatio > 0);
      if (!visible) return;

      const index = cards.indexOf(visible.target);
      const item = recommendations[index];
      viewedLists.add(key);
      trackUmami('recommendation_view', {
        ...getRecommendationExperiment(),
        surface,
        rec_uuid: recUuid,
        item_id: item?.item_id ?? item?.id,
        position: index + 1,
      });
      observer.disconnect();
    }, { threshold: [0, 0.001] });

    function observeWhileVisible() {
      observer.disconnect();
      if (document.visibilityState === 'visible' && !viewedLists.has(key)) {
        cards.forEach(card => observer.observe(card));
      }
    }

    observeWhileVisible();
    document.addEventListener('visibilitychange', observeWhileVisible);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', observeWhileVisible);
    };
  }, [recUuid, surface, recommendations, limit]);

  return listRef;
}
