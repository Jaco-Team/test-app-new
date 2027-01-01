import { ITEM_IMAGE_WIDTHS_BY_ROLE } from './itemImageWidths';

const INVALID_ITEM_IMAGE_NAMES = new Set(['', 'undefined', 'null', 'nan']);

export const DEFAULT_ITEM_IMAGE_SRC = '/jaco-logo.png';

export function normalizeItemImageName(imageName: unknown) {
  if (imageName === null || imageName === undefined) {
    return '';
  }

  const normalized = String(imageName).trim();

  if (!normalized) {
    return '';
  }

  return INVALID_ITEM_IMAGE_NAMES.has(normalized.toLowerCase())
    ? ''
    : normalized;
}

export function hasItemImage(imageName: unknown) {
  return Boolean(normalizeItemImageName(imageName));
}

export function getItemImageUrl(
  imageName: unknown,
  size = '366x366',
  format = 'jpg',
  baseUrl = process.env.NEXT_PUBLIC_YANDEX_IMG || ''
) {
  const normalized = normalizeItemImageName(imageName);

  if (!normalized) {
    return DEFAULT_ITEM_IMAGE_SRC;
  }

  const prefix = baseUrl.endsWith('/') || !baseUrl ? baseUrl : `${baseUrl}/`;
  return `${prefix}${normalized}_${size}.${format}`;
}

export function getItemImageSrcSet(
  imageName: unknown,
  format = 'webp',
  role = 'card',
  baseUrl = process.env.NEXT_PUBLIC_YANDEX_IMG || ''
) {
  const normalized = normalizeItemImageName(imageName);
  const widthsByRole: Record<string, readonly number[]> =
    ITEM_IMAGE_WIDTHS_BY_ROLE;
  const widths = widthsByRole[role];

  if (!normalized || !widths || !['jpg', 'webp'].includes(format)) {
    return undefined;
  }

  const prefix = baseUrl.endsWith('/') || !baseUrl ? baseUrl : `${baseUrl}/`;

  return widths
    .map(
      (width) => `${prefix}${normalized}_${width}x${width}.${format} ${width}w`
    )
    .join(', ');
}
