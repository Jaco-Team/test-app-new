import { describe, expect, it } from 'vitest';

import {
  GENERATED_ITEM_IMAGE_WIDTHS,
  ITEM_IMAGE_WIDTHS_BY_ROLE,
} from '@/storefront/shared/media/itemImageWidths';
import {
  buildImageSrcSet,
  selectImageCandidateWidth,
} from '@stories/shared/lib/image/responsiveImage';
import {
  createProductImageSources,
  parseProductImageLocation,
  PRODUCT_IMAGE_PROFILES,
} from '@stories/entities/product/model/productImage';
import {
  calculateMse,
  calculatePsnr,
  formatBenchmarkCsv,
} from './tools/imageMetrics';
import { getItemImageSrcSet } from '@/storefront/shared/media/itemImage';

describe('responsive image source contract', () => {
  it('uses the actual file width in every srcset descriptor', () => {
    const srcSet = buildImageSrcSet({
      baseUrl: 'https://mainimg.jacofood.ru',
      imageId: 'Vodopad_set',
      format: 'webp',
      widths: [732, 366, 466, 466],
    });

    expect(srcSet.split(', ')).toEqual([
      'https://mainimg.jacofood.ru/Vodopad_set_366x366.webp 366w',
      'https://mainimg.jacofood.ru/Vodopad_set_466x466.webp 466w',
      'https://mainimg.jacofood.ru/Vodopad_set_732x732.webp 732w',
    ]);
  });

  it('selects the smallest candidate covering the rendered pixel width', () => {
    const widths = PRODUCT_IMAGE_PROFILES.card.widths;

    expect(selectImageCandidateWidth(widths, 214, 2)).toBe(466);
    expect(selectImageCandidateWidth(widths, 303, 2)).toBe(732);
    expect(selectImageCandidateWidth(widths, 416, 2)).toBe(1168);
  });

  it('uses only real generated image widths for every display role', () => {
    Object.values(ITEM_IMAGE_WIDTHS_BY_ROLE)
      .flat()
      .forEach((width) => {
        expect(GENERATED_ITEM_IMAGE_WIDTHS).toContain(width);
      });
  });

  it('does not repeat or mislabel generated variants in legacy srcsets', () => {
    const srcSet = getItemImageSrcSet(
      'Vodopad_set',
      'webp',
      'hero',
      'https://mainimg.jacofood.ru/'
    );

    expect(srcSet?.split(', ')).toEqual(
      ITEM_IMAGE_WIDTHS_BY_ROLE.hero.map(
        (width) =>
          `https://mainimg.jacofood.ru/Vodopad_set_${width}x${width}.webp ${width}w`
      )
    );
  });

  it('uses the largest candidate only when no candidate covers the slot', () => {
    expect(selectImageCandidateWidth([366, 466], 300, 2)).toBe(466);
    expect(selectImageCandidateWidth([], 300, 2)).toBeNull();
  });

  it('recovers the image id and host from an existing variant URL', () => {
    expect(
      parseProductImageLocation(
        'https://mainimg.jacofood.ru/Filadelfiia_Lait_292x292.jpg'
      )
    ).toEqual({
      baseUrl: 'https://mainimg.jacofood.ru',
      imageId: 'Filadelfiia_Lait',
    });
  });

  it('keeps a non-variant source as a single fallback resource', () => {
    expect(createProductImageSources('/images/product.jpg', 'hero')).toEqual({
      src: '/images/product.jpg',
      sources: [],
    });
  });

  it.each(Object.entries(PRODUCT_IMAGE_PROFILES))(
    'builds ordered WebP and JPEG sources for the %s profile',
    (role, profile) => {
      const result = createProductImageSources(
        'Vodopad_set',
        role as keyof typeof PRODUCT_IMAGE_PROFILES
      );

      expect(result.sizes).toBe(profile.sizes);
      expect(result.sources.map(({ type }) => type)).toEqual([
        'image/webp',
        'image/jpeg',
      ]);

      result.sources.forEach(({ srcSet }) => {
        const descriptors = srcSet
          .split(', ')
          .map((candidate) => Number(candidate.match(/ (\d+)w$/)?.[1]));

        expect(descriptors).toEqual(profile.widths);
      });
    }
  );
});

describe('image benchmark metrics', () => {
  it('calculates deterministic MSE and PSNR values', () => {
    const reference = Buffer.from([0, 10, 20, 30]);
    const candidate = Buffer.from([0, 12, 18, 30]);
    const mse = calculateMse(reference, candidate);

    expect(mse).toBe(2);
    expect(calculatePsnr(mse)).toBeCloseTo(45.1205, 4);
    expect(calculatePsnr(0)).toBe(Number.POSITIVE_INFINITY);
  });

  it('rejects buffers that cannot be compared', () => {
    expect(() => calculateMse(Buffer.from([1]), Buffer.from([1, 2]))).toThrow(
      'Буферы должны иметь одинаковую ненулевую длину'
    );
  });

  it('serializes benchmark rows without corrupting CSV cells', () => {
    const csv = formatBenchmarkCsv([
      {
        source: 'товар, тест.jpg',
        width: 466,
        format: 'webp',
        quality: 80,
        bytes: 1000,
      },
    ]);

    expect(csv).toContain('"товар, тест.jpg",466,webp,80,1000');
  });
});
