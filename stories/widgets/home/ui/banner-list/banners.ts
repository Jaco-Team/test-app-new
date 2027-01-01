import { sampleProduct } from '@stories/entities/product/model/fixtures';
import type { Banner } from '@/storefront/widgets/home/ui/banner-list/model/types';
import content from './model/content.json';

const images = import.meta.glob<string | { src: string }>(
  '../../../../shared/lib/storybook/assets/banners/*',
  { eager: true, import: 'default' }
);
function bannerImage(file: string) {
  const image =
    images[`../../../../shared/lib/storybook/assets/banners/${file}`];
  return typeof image === 'string' ? image : image.src;
}

function createBanner(id: keyof typeof content, items: string[]): Banner {
  return {
    id,
    ...content[id],
    city: id.endsWith('_tlt') ? 'Тольятти' : undefined,
    image: bannerImage(id + '_1000x500.jpg'),
    imageWide: bannerImage(id + '_3700x1000.webp'),
    items: items.map(sampleProduct),
  };
}

export const banners: Banner[] = [
  createBanner('novogodnii_set_tlt', ['376']),
  createBanner('picca_ohotnichia_tlt', ['370']),
  createBanner('prianik_varezhka', ['375']),
  createBanner('novinki_zima_2026', ['371', '372', '374', '373', '370']),
  createBanner('kopchenyi_tunec_tlt', ['372', '373']),
];

export const comboBanner: Banner = {
  ...createBanner('mambo_tlt', ['135', '172']),
  typePromo: 2,
  promoCode: 'МАМБО',
};
