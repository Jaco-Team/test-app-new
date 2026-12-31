import { snowShapes } from './snowShapes';

export interface SnowSettings {
  shape: string;
  density: number;
  intensity: number;
  size: number;
  speed: number;
  direction: number;
}

export type ShapePool = typeof snowShapes;

const MAX_FLAKES = 240;

export function snowFlow(
  width: number,
  height: number,
  { density, intensity, speed, direction }: SnowSettings
) {
  const capacity = Math.min(
    MAX_FLAKES,
    Math.max(8, Math.round((width * height * (density + 1)) / 60000))
  );
  return {
    capacity,
    initialCount: Math.ceil(capacity * Math.min(1, 0.26 + intensity * 0.085)),
    fallSpeed: 18 + speed * 13,
    wind: Math.tan((direction * Math.PI) / 180),
  };
}

export function makeFlake(
  width: number,
  y: number,
  remainingShapes: ShapePool
) {
  // В каждой семёрке представлены все формы в случайном порядке.
  if (!remainingShapes.length) remainingShapes.push(...snowShapes);
  const index = Math.floor(Math.random() * remainingShapes.length);
  const [shape] = remainingShapes.splice(index, 1);
  const depth = 0.55 + Math.random() * 0.8;
  return {
    x: Math.random() * width,
    y,
    depth,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.9,
    opacity: Math.min(0.98, 0.42 + depth * 0.38),
    shape: shape.id,
  };
}

export function flakeRadius(size: number, depth: number) {
  return (2 + size * 1.1) * depth * 1.25;
}
