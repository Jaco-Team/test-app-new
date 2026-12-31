import { useMemo, useState } from 'react';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import type { ProfileOrder } from '@stories/entities/profile/model/demo';
import {
  cartSummary,
  bundles,
  pastaIds,
  normalizeCounts,
  canApplyRule,
  type Counts,
} from './summary';

export function useBasket(
  items: ProductItem[],
  initialCounts: Counts,
  city: string,
  initialPromo = ''
) {
  const [notice, setNotice] = useState('');
  const [order, setOrder] = useState(() => ({
    counts: normalizeCounts(items, initialCounts, initialPromo).counts,
    promo: initialPromo,
  }));
  const cart = useMemo(
    () => cartSummary(items, order.counts, order.promo, city),
    [items, order, city]
  );

  function changeQuantity(id: string, value: number) {
    if (cart.max[id] !== undefined && value > cart.max[id]) {
      if (id !== '17' && id !== '237') return;
      setNotice(
        cart.max[id]
          ? 'Вы выбрали максимальное количество приборов'
          : 'Приборы положены только к блюдам'
      );
      return;
    }
    setOrder((current) => {
      const { counts } = normalizeCounts(
        items,
        { ...current.counts, [id]: value },
        current.promo
      );
      const removed =
        current.promo === 'ПАСТАЖАКО'
          ? !pastaIds.some((key) => counts[key])
          : bundles[current.promo]?.items.includes(id) && value <= 0;
      return { counts, promo: removed ? '' : current.promo };
    });
  }

  function applyPromo(value: string) {
    const promo = value.trim().toUpperCase();
    if (!promo) {
      setOrder((current) => ({
        counts: normalizeCounts(items, current.counts).counts,
        promo: '',
      }));
      return true;
    }
    if (canApplyRule(promo, cart.lines, items)) {
      setOrder((current) => ({ ...current, promo }));
      return true;
    }
    const combo = bundles[promo];
    if (
      promo === 'ПАСТАЖАКО' &&
      city === 'Самара' &&
      pastaIds.some((id) => cart.counts[id])
    ) {
      setOrder((current) => ({ ...current, promo }));
      return true;
    }
    if (
      !combo ||
      !combo.items.every((id) => items.some((item) => item.id === id))
    )
      return false;
    setOrder(({ counts }) => {
      const next = { ...counts };
      for (const id of combo.items) next[id] = Math.max(1, counts[id] || 0);
      return { counts: next, promo };
    });
    return true;
  }

  function repeatOrder(previous: ProfileOrder) {
    if (!previous.items.length) {
      setNotice('Не удалось повторить заказ: товары больше недоступны.');
      return false;
    }
    const quantities: Counts = {};
    for (const { id, count } of previous.items) {
      if (
        !items.some((item) => item.id === id) ||
        !Number.isSafeInteger(count) ||
        count < 1
      ) {
        setNotice(
          'Не удалось повторить заказ: одна или несколько позиций больше не в продаже.'
        );
        return false;
      }
      quantities[id] = (quantities[id] ?? 0) + count;
    }
    const { counts } = normalizeCounts(items, quantities, previous.promo);
    if (!Object.values(counts).some((count) => count > 0)) {
      setNotice('Не удалось повторить заказ: товары больше недоступны.');
      return false;
    }
    setOrder({ counts, promo: previous.promo ?? '' });
    return true;
  }

  return {
    cart,
    changeQuantity,
    applyPromo,
    repeatOrder,
    notice,
    dismissNotice: () => setNotice(''),
  };
}
