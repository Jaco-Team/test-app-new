import type { ProductItem } from '@/storefront/entities/product';

export interface Banner {
  id: string;
  title: string;
  image: string;
  imageWide?: string;
  imageWebp?: string;
  imageWideWebp?: string;
  text?: string;
  city?: string;
  typePromo?: 0 | 1 | 2 | 3;
  type_illustration?: 'image' | 'video';
  video?: string;
  videoMobile?: string;
  promoCode?: string;
  items?: ProductItem[];
}
