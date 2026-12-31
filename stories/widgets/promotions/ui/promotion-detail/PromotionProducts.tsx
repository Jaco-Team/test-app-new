import { useState } from 'react';
import { Typography } from '@mui/material';
import { promotionCatalog } from '../../model/fixtures';
import { ProductAction } from '@stories/entities/product/ui/product-card/ProductAction';
import { productPrice } from '@stories/entities/product/model/productInfo';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';

interface PromotionProductsProps {
  items: ProductItem[];
  city: string;
  mobile: boolean;
  gift?: boolean;
  counts: Record<string, number>;
  onQuantityChange: (id: string, value: number) => void;
}

export function PromotionProducts({ city, items, mobile, counts, gift, onQuantityChange }: PromotionProductsProps) {
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const actionClass = mobile ? 'containerBTNItemMobile' : 'containerBTNitem';
  return (
    <div className="List">
      {items.map((item, index) => (
        <div key={item.id} className="offer-dish">
          <span className="itemNumber">{index + 1}.</span>
          <div className="itemImg">
            <button type="button" aria-label={`Открыть ${item.name}`} onClick={() => {
              const original = gift && promotionCatalog(city).find(dish => dish.id === item.id);
              setSelected(original || item);
            }}>
              <img src={item.img_app} alt="" width={366} height={366} loading="lazy" />
            </button>
          </div>
          <div className="itemDesc">
            <Typography className="ItemName" component="span" variant={mobile ? 'h5' : 'body1'}>
              {item.name}
            </Typography>
            <Typography className="ItemDesk" component={mobile ? 'span' : 'div'} variant={mobile ? 'h5' : 'body1'}>
              {item.marc_desc || item.tmp_desc}
            </Typography>
            {Number(item.price) > 0 && (gift ? (
              <div className={actionClass}><span>{productPrice(item.price)}</span></div>
            ) : (
              <ProductAction
                className={actionClass}
                mobile={mobile} item={item} count={counts[item.id] ?? 0}
                changeQuantity={(quantity) => onQuantityChange(item.id, quantity)}
              />
            ))}
          </div>
        </div>
      ))}
      {selected && (
        <ProductModal
          isOpen onClose={() => setSelected(null)}
          catalog={promotionCatalog(city).map((item) => ({
            ...item, count: String(counts[item.id] ?? 0),
          }))}
          product={{ ...selected, count: String(counts[selected.id] ?? 0) }}
          onProductQuantityChange={onQuantityChange}
          onQuantityChange={(value) => onQuantityChange(selected.id, value)}
        />
      )}
    </div>
  );
}
