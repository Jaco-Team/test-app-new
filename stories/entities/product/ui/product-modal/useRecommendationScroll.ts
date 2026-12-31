import {
  useRef,
  type PointerEvent,
  type MouseEvent,
  type UIEvent,
} from 'react';

interface Gesture {
  id: number;
  x: number;
  y: number;
  left: number;
  moved: boolean;
}

// Пороги и задержки из site/features/recommendations/ui/recommendationMobileList.tsx.
export function useRecommendationScroll() {
  const gesture = useRef<Gesture | null>(null);
  const blockedUntil = useRef(0);
  const suppress = (event: UIEvent, ms: number) => {
    blockedUntil.current = Math.max(blockedUntil.current, event.timeStamp + ms);
  };
  function finish(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    if (current.moved || Math.abs(event.clientY - current.y) > 8)
      suppress(event, 350);
    gesture.current = null;
    const list = event.currentTarget;
    list.classList.remove('RecommendationModalCardMobileListDragging');
    if (list.hasPointerCapture(current.id))
      list.releasePointerCapture(current.id);
  }

  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      const list = event.currentTarget;
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        list.scrollWidth <= list.clientWidth
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          '.RecommendationModalCardMobilePrice, .RecommendationModalCardMobileCounter'
        )
      )
        return;
      gesture.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: list.scrollLeft,
        moved: false,
      };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const current = gesture.current;
      if (!current || current.id !== event.pointerId) return;
      const dx = event.clientX - current.x;
      // На сенсорном экране прокруткой управляет браузер.
      if (event.pointerType === 'touch') {
        current.moved ||=
          Math.max(Math.abs(dx), Math.abs(event.clientY - current.y)) > 8;
        return;
      }
      const list = event.currentTarget;
      if (!current.moved) {
        if (Math.abs(dx) < 8) return;
        current.moved = true;
        list.setPointerCapture(current.id);
        list.classList.add('RecommendationModalCardMobileListDragging');
      }
      event.preventDefault();
      list.scrollLeft = current.left - dx;
    },
    onPointerLeave(event: PointerEvent<HTMLDivElement>) {
      if (!gesture.current?.moved) finish(event);
    },
    onLostPointerCapture: finish,
    onPointerCancel: finish,
    onPointerUp: finish,
    onScroll: (event: UIEvent<HTMLDivElement>) => suppress(event, 250),
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      // Клавиатурный ввод не порождает ложных кликов после жестов.
      if (event.detail === 0 || event.timeStamp >= blockedUntil.current) return;
      event.stopPropagation();
      event.preventDefault();
    },
  };
}
