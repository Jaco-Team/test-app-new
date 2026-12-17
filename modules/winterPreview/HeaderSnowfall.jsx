import { useEffect, useRef } from 'react';

import { flakeRadius, makeFlake, snowFlow } from './snowMotion';
import { loadSnowSprites } from './snowShapes';
import styles from './snowfall.module.scss';

function fillHeader(layer, sprites, settings, { width, height }) {
  if (!width || !height) return;
  const { initialCount, fallSpeed, wind } = snowFlow(width, height, settings);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const remainingShapes = [];
  const flakes = document.createDocumentFragment();
  const animations = [];

  for (let i = 0; i < initialCount; i++) {
    const flake = makeFlake(width, 0, remainingShapes);
    const size = flakeRadius(settings.size, flake.depth) * 2;
    const shape = settings.shape === 'mixed' ? flake.shape : settings.shape;
    const sprite = sprites.get(shape) || sprites.get('crystal');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(size * dpr);
    canvas.style.width = canvas.style.height = size + 'px';
    canvas.style.left = flake.x - size / 2 + 'px';
    canvas.style.opacity = flake.opacity;
    canvas.getContext('2d')?.drawImage(sprite, 0, 0, canvas.width, canvas.height);

    // Рисуем один раз. Во время прокрутки браузер сам перемещает готовые снежинки.
    const distance = height + size;
    const seconds = distance / (fallSpeed * flake.depth);
    const duration = seconds * 1000;
    const endAngle = flake.angle + flake.spin * seconds;
    const animation = canvas.animate([
      { transform: `translate3d(0, -${size}px, 0) rotate(${flake.angle}rad)` },
      { transform: `translate3d(${distance * wind}px, ${height}px, 0) rotate(${endAngle}rad)` },
    ], {
      duration,
      delay: -duration * (i + Math.random()) / initialCount,
      iterations: Infinity,
    });
    animations.push(animation);
    flakes.append(canvas);
  }
  layer.replaceChildren(flakes);
  return () => {
    for (const animation of animations) animation.cancel();
    layer.replaceChildren();
  };
}

export default function HeaderSnowfall({ settings }) {
  const ref = useRef(null);

  useEffect(() => {
    const layer = ref.current;
    let disposed = false;
    let observer;
    let clear;
    loadSnowSprites().then((sprites) => {
      if (disposed) return;
      // Сворачивание адресной строки на iPhone меняет окно, но не размеры шапки.
      observer = new ResizeObserver(([entry]) => {
        clear?.();
        clear = fillHeader(layer, sprites, settings, entry.contentRect);
      });
      observer.observe(layer);
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      clear?.();
    };
  }, [settings]);

  return <span ref={ref} className={styles.snowfall} aria-hidden="true" />;
}
