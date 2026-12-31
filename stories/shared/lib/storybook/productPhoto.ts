/// <reference types="vite/client" />

// Vite отдаёт строку, а адаптер Next.js может вернуть объект с полем src.
const photos = import.meta.glob<string | { src: string }>('./assets/*.webp', {
  eager: true,
  import: 'default',
});

export function productPhoto(name: string) {
  const photo = photos[`./assets/${name}.webp`];
  if (!photo) throw new Error(`Отсутствует фотография товара ${name}.webp`);
  return typeof photo === 'string' ? photo : photo.src;
}
