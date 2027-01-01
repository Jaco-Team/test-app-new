import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Вычисляем положение относительно той ленты, в которой добавили товар.
// Вложенные окна могут одновременно содержать несколько лент.
function position(list: HTMLElement) {
  if (window.innerWidth <= 667) return undefined;
  const panel = list
    .closest('.MuiDialog-paper, #simple-popover .MuiPaper-root')
    ?.getBoundingClientRect();
  const column = list
    .closest('.modalCardItemPC .SecondItem')
    ?.getBoundingClientRect();
  const left =
    column && window.innerWidth >= 991
      ? column.left
      : panel
        ? panel.left + 20
        : window.innerWidth / 2 - 180;
  return {
    left: Math.max(16, Math.min(left, window.innerWidth - 376)),
    top: Math.max(16, (panel?.top ?? 72) + 20),
  };
}

export function RecommendationToast({
  list,
  onDismiss,
  duration = 3000,
}: {
  list: HTMLElement;
  duration?: number;
  onDismiss: () => void;
}) {
  const [style, setStyle] = useState(() => position(list));
  useLayoutEffect(() => {
    const update = () => setStyle(position(list));
    const timeout = window.setTimeout(onDismiss, duration);
    window.addEventListener('resize', update);
    window.addEventListener('pointerdown', onDismiss);
    window.addEventListener('keydown', onDismiss);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('resize', update);
      window.removeEventListener('pointerdown', onDismiss);
      window.removeEventListener('keydown', onDismiss);
    };
  }, [list, onDismiss, duration]);
  return createPortal(
    <div
      className="RecommendationAddedToast"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={style}
    >
      <picture>
        <source
          media="(max-width: 667px)"
          srcSet="/recommendations/check-added-mobile.svg"
        />
        <img src="/recommendations/check-added.svg" alt="" />
      </picture>
      <span>Готово! Товар добавлен в корзину</span>
    </div>,
    document.body
  );
}
