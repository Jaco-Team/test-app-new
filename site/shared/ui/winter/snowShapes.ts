import snowflakeAtlas from './snowflakes.webp';

const atlasShapes = [
  { id: 'fern', label: 'Ледяной папоротник' },
  { id: 'hexagon', label: 'Шестигранная пластинка' },
  { id: 'arrow', label: 'Ромбовая звезда' },
  { id: 'whirl', label: 'Снежный вихрь' },
  { id: 'wreath', label: 'Ажурный венок' },
  { id: 'crown', label: 'Двойная корона' },
];

export const snowShapes = [
  ...atlasShapes,
  { id: 'crystal', label: 'Кристаллы' },
];

function createCrystal() {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  ctx.translate(32, 32);
  ctx.strokeStyle = '#7599b1';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -28);
    for (const [height, reach] of [
      [11, 8],
      [19, 6],
    ]) {
      ctx.moveTo(-reach, -height - reach);
      ctx.lineTo(0, -height);
      ctx.lineTo(reach, -height - reach);
    }
    ctx.rotate(Math.PI / 3);
  }
  ctx.lineWidth = 5.2;
  ctx.stroke();
  ctx.strokeStyle = '#f6fcff';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  return sprite;
}

async function prepareSprites() {
  const crystal = createCrystal();
  // При ошибке загрузки любой режим по-прежнему показывает снег.
  const sprites = new Map(snowShapes.map(({ id }) => [id, crystal]));
  const image = new Image();
  const atlas = snowflakeAtlas as string | { src: string };
  image.src = typeof atlas === 'string' ? atlas : atlas.src;
  try {
    await image.decode();
  } catch {
    return sprites;
  }

  const size = 128;
  if (image.naturalWidth !== size * 3 || image.naturalHeight !== size * 2)
    return sprites;

  for (const [index, { id }] of atlasShapes.entries()) {
    const cell = document.createElement('canvas');
    cell.width = cell.height = size;
    const ctx = cell.getContext('2d');
    if (!ctx) continue;
    const x = (index % 3) * size;
    const y = Math.floor(index / 3) * size;
    ctx.drawImage(image, x, y, size, size, 0, 0, size, size);
    sprites.set(id, cell);
  }
  return sprites;
}

export type SpriteMap = Awaited<ReturnType<typeof prepareSprites>>;
let spritesPromise: Promise<SpriteMap>;
export function loadSnowSprites() {
  if (typeof document === 'undefined')
    return Promise.resolve(new Map<string, HTMLCanvasElement>());
  if (!spritesPromise) spritesPromise = prepareSprites();
  return spritesPromise;
}
