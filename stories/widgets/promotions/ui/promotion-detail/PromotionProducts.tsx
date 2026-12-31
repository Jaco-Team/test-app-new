import { Typography } from '@/site/shared/ui/PageMaterial';
import type { ReactNode } from 'react';
import { ProductAction } from '@stories/entities/product/ui/product-card/ProductAction';
import { productPrice } from '@stories/entities/product/model/productInfo';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';

interface PromotionProductsProps {
  items: ProductItem[];
  renderProductImage?: (item: ProductItem) => ReactNode;
  onOpenProduct: (item: ProductItem, gift?: boolean) => void;
  mobile: boolean;
  gift?: boolean;
  counts: Record<string, number>;
  onQuantityChange: (id: string, value: number) => void;
}

export function PromotionProducts({
  renderProductImage,
  onOpenProduct,
  items,
  mobile,
  counts,
  gift,
  onQuantityChange,
}: PromotionProductsProps) {
  const actionClass = mobile ? 'containerBTNItemMobile' : 'containerBTNitem';
  return (
    <div className="List">
      {items.map((item, index) => (
        <div key={`${item.id}-${index}`} className="offer-dish">
          <span className="itemNumber">{index + 1}.</span>
          <div className="itemImg">
            <button
              type="button"
              aria-label={`Открыть ${item.name}`}
              onClick={() => onOpenProduct(item, gift)}
            >
              {renderProductImage ? (
                renderProductImage(item)
              ) : (
                <img
                  src={item.img_app}
                  alt=""
                  width={366}
                  height={366}
                  loading="lazy"
                />
              )}
            </button>
          </div>
          <div className="itemDesc">
            <Typography
              className="ItemName"
              component="span"
              variant={mobile ? 'h5' : 'body1'}
            >
              {item.name}
            </Typography>
            <Typography
              className="ItemDesk"
              component={mobile ? 'span' : 'div'}
              variant={mobile ? 'h5' : 'body1'}
            >
              {item.marc_desc || item.tmp_desc}
            </Typography>
            {Number(item.price) > 0 &&
              (gift ? (
                <div className={actionClass}>
                  <span>{productPrice(item.price)}</span>
                </div>
              ) : (
                <ProductAction
                  className={actionClass}
                  mobile={mobile}
                  item={item}
                  count={counts[item.id] ?? 0}
                  changeQuantity={(quantity) =>
                    onQuantityChange(item.id, quantity)
                  }
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
