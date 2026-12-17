import { useEffect, useRef } from 'react';
import { loadSnowSprites, snowShapes } from './snowShapes';
import styles from './snowfall.module.scss';

const TURN = Math.PI * 2;
const MAX_FLAKES = 240;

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

  function makeFlake(y) {
    // В каждой семёрке представлены все формы в случайном порядке.
    if (!remainingShapes.length) remainingShapes.push(...snowShapes);
    const index = Math.floor(Math.random() * remainingShapes.length);
    const [shape] = remainingShapes.splice(index, 1);
    return {
      x: Math.random() * width,
      y,
      depth: 0.55 + Math.random() * 0.8,
      angle: Math.random() * TURN,
      spin: (Math.random() - 0.5) * 0.9,
      shape: shape.id,
    };
  }

  function draw(delta = 0) {
    if (!sprites || !settings || !width || !height || document.hidden) return;
    const { density, intensity, size, speed, direction, shape } = settings;
    const area = width * height;
    const capacity = Math.min(MAX_FLAKES, Math.max(8, Math.round(area * (density + 1) / 60000)));
    const fallSpeed = 18 + speed * 13;
    const wind = Math.tan(direction * Math.PI / 180);

    // При открытии и увеличении плотности снег уже виден по всей высоте окна.
    if (previousDensity === undefined || density > previousDensity) {
      const initialCount = Math.ceil(capacity * Math.min(1, 0.26 + intensity * 0.085));
      while (flakes.length < initialCount) flakes.push(makeFlake(Math.random() * height));
    }
    previousDensity = density;
    if (flakes.length > capacity) flakes.length = capacity;

    spawnCredit += delta * (capacity * fallSpeed / height) * (0.25 + intensity * 0.2);
    const arrivals = Math.min(Math.floor(spawnCredit), capacity - flakes.length);
    for (let i = 0; i < arrivals; i++) flakes.push(makeFlake(-20));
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
      const radius = (2 + size * 1.1) * f.depth * 1.25;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.globalAlpha = Math.min(0.98, 0.42 + f.depth * 0.38);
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

export default function Snowfall({ settings, paused = false, fullscreen = false }) {
  const canvas = useRef(null);
  const snow = useRef(null);

  useEffect(() => {
    snow.current = mountSnow(canvas.current);
    return () => snow.current?.destroy();
  }, []);

  useEffect(() => {
    snow.current?.update(settings, paused);
  }, [settings, paused]);

  const className = fullscreen ? styles.fullscreen : styles.snowfall;
  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
