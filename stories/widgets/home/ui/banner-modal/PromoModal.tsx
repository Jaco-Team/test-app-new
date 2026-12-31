import { useState } from 'react';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import type { ProductRelations } from '@stories/entities/product/ui/product-modal/model/types';
import type { Banner } from '../banner-list/model/types';
import { PromoPanel } from './PromoPanel';
import './PromoStories.scss';

export interface BannerActions extends Omit<ProductRelations, 'onProductQuantityChange'> {
  counts?: Record<string, number>;
  onQuantityChange?: (id: string, value: number) => void;
  onApplyPromo?: (code: string) => boolean | Promise<boolean>;
}

interface PromoModalProps extends BannerActions {
  isOpen: boolean;
  onClose: () => void;
  banner: Banner;
}

export function PromoModal(props: PromoModalProps) {
  return props.isOpen ? <BannerDetails key={props.banner.id} {...props} /> : null;
}

function BannerDetails({
  banner, onClose, counts, onQuantityChange, onApplyPromo, ...relations
}: PromoModalProps) {
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const [localCounts, setLocalCounts] = useState<Record<string, number>>({});
  const quantity = (item: ProductItem) => counts?.[item.id] ?? localCounts[item.id] ?? (Number(item.count) || 0);
  const changeQuantity = (id: string, value: number) => {
    if (!counts) setLocalCounts((prev) => ({ ...prev, [id]: value }));
    onQuantityChange?.(id, value);
  };

  return (
    <>
      <PromoPanel
        banner={banner}
        onClose={onClose}
        paused={Boolean(selected)}
        quantity={quantity}
        changeQuantity={(item, value) => changeQuantity(item.id, value)}
        onApplyPromo={onApplyPromo}
        onOpenProduct={(item) => {
          const original = banner.typePromo === 2 && relations.catalog?.find(dish => dish.id === item.id);
          setSelected(original || item);
        }}
      />
      {selected && (
        <ProductModal
          {...relations}
          isOpen onClose={() => setSelected(null)}
          product={{ ...selected, count: String(quantity(selected)) }}
          onQuantityChange={(value) => changeQuantity(selected.id, value)}
          onProductQuantityChange={changeQuantity}
        />
      )}
    </>
  );
}
