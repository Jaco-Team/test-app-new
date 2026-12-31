import { useCallback, useEffect, useRef } from 'react';
import { driftShapes } from './driftShapes';
import styles from './snowdrifts.module.scss';

const CARD_SELECTOR = '.CardItemPC, .CardItemMobile';
const ANCHORS = {
  photo: '.imgItem, .CardImg',
  title: '.CardNameItem',
  cart: '.containerBTN > :first-child, .containerBTNMobile > :first-child',
};
export type Placement = keyof typeof ANCHORS | 'screen';
const IDLE_MS = 20_000;
const SHED_MS = 750;

function shuffledShapes() {
  const ids = driftShapes.map((shape) => shape.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function removeBank(node: HTMLElement) {
  node.classList.remove(styles.bank, styles.full, styles.shedding);
  delete node.dataset.snowPlacement;
  delete node.dataset.snowVariant;
}

function cardKey(card: Element) {
  return (
    card.id ||
    card.getAttribute('name') ||
    card.querySelector(ANCHORS.title)?.textContent
  );
}

export default function useSnowdrifts(
  rootRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  paused: boolean,
  placement: Placement = 'photo'
) {
  const controls = useRef<{ show(): void; move(location: Placement): void }>(
    null
  );
  const variants = useRef(new Map<string, string>());
  const shapeOrder = useRef<string[]>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const root = rootRef.current;
    if (!root || !enabled || paused) return;
    if (!shapeOrder.current) shapeOrder.current = shuffledShapes();

    const snowy = new Map<HTMLElement, string>();
    const order = shapeOrder.current;
    let location: Placement = 'photo';
    let idleTimer: ReturnType<typeof setTimeout>;
    let shedTimer: ReturnType<typeof setTimeout> | undefined;
    let scanFrame: number;
    let revealRequested = false;
    let showFull = false;
    let lastScrollY = window.scrollY;

    function clearBanks() {
      clearTimeout(shedTimer);
      shedTimer = undefined;
      for (const node of snowy.keys()) removeBank(node);
      snowy.clear();
    }

    function decorate(
      node: HTMLElement,
      key: string,
      variant?: string,
      full = false
    ) {
      node.dataset.snowPlacement = location;
      if (variant) node.dataset.snowVariant = variant;
      node.classList.add(styles.bank);
      if (full) node.classList.add(styles.full);
      snowy.set(node, key);
    }

    function scanTargets() {
      if (shedTimer !== undefined) return;
      if (location === 'screen') {
        const ground = root.querySelector<HTMLElement>('[data-snow-ground]');
        if (ground) decorate(ground, 'screen');
        showFull = false;
        return;
      }

      // При добавлении в корзину React заменяет кнопку на счётчик. Переносим
      // снег на новый элемент той же позиции, даже если рост уже приостановлен.
      const replaced = new Set();
      for (const [node, key] of snowy) {
        const card = root.contains(node) && node.closest(CARD_SELECTOR);
        const currentKey = card && cardKey(card);
        if (key !== currentKey || !node.classList.contains(styles.bank)) {
          replaced.add(key);
          if (currentKey) replaced.add(currentKey);
          removeBank(node);
          snowy.delete(node);
        }
      }
      const growing = root.classList.contains(styles.accumulating);
      if (!growing && !replaced.size) return;

      const margin = revealRequested
        ? Math.min(120, window.innerHeight / 5)
        : 0;
      let closest = null;
      let shortestDistance = Infinity;
      let added = false;
      for (const card of root.querySelectorAll(CARD_SELECTOR)) {
        const key = cardKey(card);
        if (!key) continue;
        // Выдаём стили в порядке каталога, включая строки за краем экрана.
        // Один и тот же товар сохраняет вариант при фильтрации и смене раскладки.
        if (!variants.current.has(key)) {
          variants.current.set(
            key,
            order[variants.current.size % order.length]
          );
        }
        const target = card.querySelector<HTMLElement>(ANCHORS[location]);
        if (!target || (!growing && !replaced.has(key))) continue;
        const rect = target.getBoundingClientRect();
        if (
          !rect.width ||
          !rect.height ||
          rect.right <= 0 ||
          rect.left >= window.innerWidth
        )
          continue;
        if (rect.top >= margin && rect.top < window.innerHeight - margin) {
          decorate(
            target,
            key,
            variants.current.get(key),
            showFull || replaced.has(key)
          );
          added = true;
        } else if (revealRequested) {
          const distance = Math.abs(
            rect.top + rect.height / 2 - window.innerHeight / 2
          );
          if (distance < shortestDistance) {
            closest = target;
            shortestDistance = distance;
          }
        }
      }

      if (revealRequested && !added && closest) {
        closest.scrollIntoView({ block: 'center', behavior: 'instant' });
        lastScrollY = window.scrollY;
        revealRequested = false;
        scanTargets();
        return;
      }
      if (added) {
        showFull = false;
        revealRequested = false;
      }
    }

    function scheduleScan(changes: MutationRecord[]) {
      // Свои добавления классов игнорируем; React может переписать className кнопки.
      const relevant = changes.some(
        ({ type, attributeName, target }) =>
          type === 'childList' ||
          attributeName === 'id' ||
          (target instanceof HTMLElement &&
            snowy.has(target) &&
            !target.classList.contains(styles.bank))
      );
      if (!relevant) return;
      cancelAnimationFrame(scanFrame);
      scanFrame = requestAnimationFrame(scanTargets);
    }

    const observer = new MutationObserver(scheduleScan);

    function startGrowth() {
      if (document.hidden) return;
      root.classList.add(styles.accumulating);
      scanTargets();
      if (location !== 'screen') {
        observer.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['id', 'class'],
        });
      }
    }

    function stopGrowth() {
      clearTimeout(idleTimer);
      cancelAnimationFrame(scanFrame);
      root.classList.remove(styles.accumulating);
      revealRequested = false;
      showFull = false;
    }

    function noteActivity() {
      stopGrowth();
      if (!document.hidden) idleTimer = setTimeout(startGrowth, IDLE_MS);
    }

    function onScroll() {
      if (lastScrollY === window.scrollY) return;
      lastScrollY = window.scrollY;
      noteActivity();
      if (shedTimer !== undefined || !snowy.size) return;
      if (location === 'screen') {
        clearBanks();
        return;
      }
      observer.disconnect();
      for (const node of snowy.keys()) node.classList.add(styles.shedding);
      shedTimer = setTimeout(clearBanks, SHED_MS);
    }

    function onVisibilityChange() {
      if (document.hidden) {
        observer.disconnect();
        clearBanks();
      }
      noteActivity();
    }

    controls.current = {
      show() {
        if (document.hidden) return;
        clearTimeout(idleTimer);
        if (shedTimer !== undefined) clearBanks();
        revealRequested = location !== 'screen';
        showFull = true;
        startGrowth();
      },
      move(nextLocation) {
        if (location === nextLocation) return;
        const transfer =
          shedTimer === undefined &&
          (snowy.size > 0 || root.classList.contains(styles.accumulating));
        observer.disconnect();
        clearBanks();
        location = nextLocation;
        if (transfer) {
          // Переключение переносит шапки без автоматической прокрутки страницы.
          stopGrowth();
          showFull = true;
          startGrowth();
        } else {
          noteActivity();
        }
      },
    };

    const activityEvents = [
      'pointermove',
      'pointerdown',
      'keydown',
      'wheel',
      'touchmove',
    ];
    for (const event of activityEvents) {
      window.addEventListener(event, noteActivity, { passive: true });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', noteActivity);
    document.addEventListener('visibilitychange', onVisibilityChange);
    noteActivity();

    return () => {
      controls.current = null;
      for (const event of activityEvents)
        window.removeEventListener(event, noteActivity);
      window.removeEventListener('resize', noteActivity);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      observer.disconnect();
      stopGrowth();
      clearBanks();
    };
  }, [rootRef, enabled, paused]);

  useEffect(() => {
    controls.current?.move(placement);
  }, [placement, enabled, paused, rootRef]);

  return useCallback(() => controls.current?.show(), []);
}
