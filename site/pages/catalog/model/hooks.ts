import { useEffect, useState } from 'react';
import type { Category } from '@/site/entities/session/model/contracts';

// Последний раздел, пересёкший границу меню. Находим его без измерения
// всех предыдущих разделов и без выделения массива на каждом скролле.
function visibleCategory(categories: Category[]) {
  const edge = 250 - document.body.scrollTop;
  for (let i = categories.length - 1; i >= 0; i--) {
    const category = categories[i];
    const section = document.getElementById('cat' + category.id);
    if (section) {
      if (section.getBoundingClientRect().top < edge) return category;
      continue;
    }
    const children = category.cats ?? [];
    for (let j = children.length - 1; j >= 0; j--) {
      const child = document.getElementById('cat' + children[j].id);
      if (child && child.getBoundingClientRect().top < edge) return children[j];
    }
  }
}

export default function useCheckCat(categories: Category[]) {
  const [active, setActive] = useState({ id: 0, parent_id: 0 });

  useEffect(() => {
    if (!categories?.length) return;
    let frame: number | undefined;
    let lastPosition = -Infinity;

    function update() {
      frame = undefined;
      const position = document.documentElement.scrollTop;
      if (position > 5 && Math.abs(position - lastPosition) <= 4) return;
      lastPosition = position;
      const category = visibleCategory(categories);
      if (!category && position > 5) return;
      const id = Number(category?.id) || 0;
      const parent_id = Number(category?.parent_id) || 0;
      setActive((previous) =>
        previous.id === id && previous.parent_id === parent_id
          ? previous
          : { id, parent_id }
      );
    }

    function scheduleUpdate() {
      frame ??= window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [categories]);

  return active;
}
