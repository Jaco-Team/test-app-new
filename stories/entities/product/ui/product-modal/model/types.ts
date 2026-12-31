import type { ReactNode } from 'react';
import type { ProductItem } from '../../product-card/model/types';

export type { RollItem } from '../../product-card/model/types';

export interface ProductRelations {
  catalog?: ProductItem[];
  recommendations?: ProductItem[];
  allergensUrl?: string;
  onProductQuantityChange?: (id: string, value: number) => void;
}

export interface ProductModalProps extends ProductRelations {
  /** Ограничение для отдельного просмотра адаптивных изображений. */
  heroMaxWidth?: number;
  isOpen: boolean;
  onClose: () => void;
  product: ProductItem;
  onQuantityChange: (value: number) => void;
}

export type ProductSection = 'start' | 'set' | 'value';

export type RenderProductImage = (image: {
  src: string;
  alt: string;
  role: 'hero' | 'thumbnail';
  mobile: boolean;
}) => ReactNode;
