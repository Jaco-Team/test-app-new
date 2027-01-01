import { Typography } from '@/storefront/shared/ui/PageMaterial';
import { productDetails } from '../../model/productInfo';
import type { ProductItem } from '../../model/types';

interface ProductSummaryProps {
  item: ProductItem;
  mobile: boolean;
  descriptionId?: string;
}

export function ProductSummary({
  item,
  mobile,
  descriptionId,
}: ProductSummaryProps) {
  const { rolls, pieces, weight } = productDetails(item);
  const sideOffset =
    !rolls && pieces && weight && !mobile ? ' withSideOffset' : '';

  return (
    <>
      <Typography
        className="CardNameItem"
        component="span"
        variant={mobile ? 'body1' : 'h5'}
      >
        {item.name}
      </Typography>
      <div
        className="dop_text"
        style={
          mobile
            ? undefined
            : {
                justifyContent: item.cat_id === '4' ? 'space-evenly' : 'center',
              }
        }
      >
        {rolls && <span className="first_text">{rolls}</span>}
        {rolls && (pieces || weight) && !mobile && <span className="divider" />}
        {pieces && <span className={`second_text${sideOffset}`}>{pieces}</span>}
        {pieces && weight && !mobile && <span className="divider" />}
        {weight && <span className={`third_text${sideOffset}`}>{weight}</span>}
      </div>
      <div id={descriptionId} className="desc_text">
        {item.marc_desc || item.tmp_desc}
      </div>
    </>
  );
}
