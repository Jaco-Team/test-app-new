import { useEffect, useRef } from 'react';
import { loadSnowSprites } from './snowShapes';
import { flakeRadius, makeFlake, snowFlow } from './snowMotion';
import styles from './snowfall.module.scss';

function mountSnow(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const flakes = [];
  const remainingShapes = [];
  let sprites;
  let disposed = false;
  let settings, paused, width, height, frame, lastTime;
  let previousDensity;
  let spawnCredit = 0;

  function draw(delta = 0) {
    if (!sprites || !settings || !width || !height || document.hidden) return;
    const { density, intensity, size, shape } = settings;
    const { capacity, initialCount, fallSpeed, wind } = snowFlow(width, height, settings);

    // При открытии и увеличении плотности снег уже виден по всей высоте окна.
    if (previousDensity === undefined || density > previousDensity) {
      while (flakes.length < initialCount) {
        flakes.push(makeFlake(width, Math.random() * height, remainingShapes));
      }
    }
    previousDensity = density;
    if (flakes.length > capacity) flakes.length = capacity;

    spawnCredit += delta * (capacity * fallSpeed / height) * (0.25 + intensity * 0.2);
    const arrivals = Math.min(Math.floor(spawnCredit), capacity - flakes.length);
    for (let i = 0; i < arrivals; i++) flakes.push(makeFlake(width, -20, remainingShapes));
    spawnCredit %= 1;

    ctx.clearRect(0, 0, width, height);
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      const fall = fallSpeed * f.depth * delta;
      f.y += fall;
      if (f.y > height + 24) {
        flakes.splice(i, 1);
        continue;
      }
      f.angle += f.spin * delta;
      f.x += fall * wind + Math.sin(f.angle + f.y / 100) * 7 * delta;
      if (f.x < -24) f.x += width + 48;
      if (f.x > width + 24) f.x -= width + 48;

      const shapeId = shape === 'mixed' ? f.shape : shape;
      const radius = flakeRadius(size, f.depth);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.globalAlpha = f.opacity;
      ctx.drawImage(sprites.get(shapeId) || sprites.get('crystal'), -radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }
  }

  function tick(time) {
    if (time - lastTime >= 15) {
      draw(Math.min((time - lastTime) / 1000, 0.06));
      lastTime = time;
    }
    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    cancelAnimationFrame(frame);
    if (document.hidden || !settings || !sprites) return;
    draw();
    if (!paused) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    for (const f of flakes) {
      f.x *= bounds.width / width;
      f.y *= bounds.height / height;
    }
    width = bounds.width;
    height = bounds.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5000000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    draw();
  }

  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncPlayback);
  loadSnowSprites().then((loaded) => {
    if (disposed) return;
    sprites = loaded;
    syncPlayback();
  });
  return {
    update(nextSettings, nextPaused) {
      settings = nextSettings;
      paused = nextPaused;
      syncPlayback();
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', syncPlayback);
    },
  };
}

export default function Snowfall({ settings, paused }) {
  const canvas = useRef(null);
  const snow = useRef(null);

  useEffect(() => {
    snow.current = mountSnow(canvas.current);
    return () => snow.current?.destroy();
  }, []);

  useEffect(() => {
    snow.current?.update(settings, paused);
  }, [settings, paused]);

  return <canvas ref={canvas} className={styles.fullscreen} aria-hidden="true" />;
}
