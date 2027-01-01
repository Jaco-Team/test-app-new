import { useState } from 'react';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import type { ProductItem } from '@/storefront/entities/product';
import { promotionCatalog } from '../../model/fixtures';
import type { PromotionActions } from '@/storefront/widgets/promotions/ui/promotion-detail/BannerFullPC';
import './BannerFullPC.scss';

export type PreviewActions = Omit<PromotionActions, 'onOpenProduct'>;

// В витрине открываем локальное блюдо, на сайте карточку загружает getItem.
export function usePromotionPreview({
  city,
  counts,
  onQuantityChange,
}: PreviewActions) {
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const onOpenProduct: PromotionActions['onOpenProduct'] = (item, gift) => {
    const original =
      gift && promotionCatalog(city).find((dish) => dish.id === item.id);
    setSelected(original || item);
  };

  const modal = selected && (
    <ProductModal
      isOpen
      onClose={() => setSelected(null)}
      catalog={promotionCatalog(city).map((item) => ({
        ...item,
        count: String(counts[item.id] ?? 0),
      }))}
      product={{ ...selected, count: String(counts[selected.id] ?? 0) }}
      onProductQuantityChange={onQuantityChange}
      onQuantityChange={(value) => onQuantityChange(selected.id, value)}
    />
  );
  return { onOpenProduct, modal };
}
