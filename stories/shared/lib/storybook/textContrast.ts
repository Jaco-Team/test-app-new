// Проверяем текст на однотонных подложках, включая полупрозрачные цвета.
export function textContrast(element: Element) {
  const canvas = element.ownerDocument.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Для проверки контраста нужен Canvas 2D');

  const paint = (color: string) => {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  };
  const luminance = () => {
    const [r, g, b] = Array.from(
      context.getImageData(0, 0, 1, 1).data,
      (channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      }
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const layers: string[] = [];
  for (let node: Element | null = element; node; node = node.parentElement)
    layers.push(getComputedStyle(node).backgroundColor);
  paint('white');
  layers.reverse().forEach(paint);
  const background = luminance();
  paint(getComputedStyle(element).color);
  const foreground = luminance();
  return (
    (Math.max(foreground, background) + 0.05) /
    (Math.min(foreground, background) + 0.05)
  );
}
