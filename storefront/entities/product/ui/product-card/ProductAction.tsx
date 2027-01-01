import { useRef } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';
import { itemQuantityLimit } from '@/storefront/shared/lib/cartLimits';
import { QuantityControl } from '@/storefront/shared/ui/quantity-control/QuantityControl';
import { productPrice } from '../../model/productInfo';
import type { ProductItem } from '../../model/types';

export type CartCtaVariant = 'control' | 'cta_text_price';

// В Storybook вариант задаётся явно, на сайте приходит из эксперимента Метрики.
const priceWithText = {
  textTransform: 'none',
  border: 'none',
  borderRadius: '999px',
  backgroundColor: '#CC0033',
  color: '#FFFFFF !important',
  fontWeight: 500,
  boxShadow: 'none',
  '&:hover': { backgroundColor: '#B8002E', boxShadow: 'none' },
};

interface ProductActionProps {
  item: ProductItem;
  ctaVariant?: CartCtaVariant;
  mobile: boolean;
  modal?: boolean;
  holdToClear?: boolean;
  disabled?: boolean;
  className?: string;
  count: number;
  limit?: number;
  changeQuantity: (count: number) => void;
}

export function ProductAction({
  item,
  mobile,
  modal,
  holdToClear,
  disabled,
  className,
  count,
  limit = itemQuantityLimit(Number(item.id)),
  changeQuantity,
  ctaVariant,
}: ProductActionProps) {
  const price = productPrice(item.price);
  const withText = ctaVariant === 'cta_text_price';
  const restoreFocus = useRef(false);

  const focusAction = (button: HTMLButtonElement | null) => {
    if (button && restoreFocus.current) {
      restoreFocus.current = false;
      button.focus();
    }
  };

  return (
    <div
      className={
        className ??
        (mobile
          ? modal
            ? 'containerBTN_ModalMObile'
            : 'containerBTNMobile'
          : 'containerBTN')
      }
      role="group"
      aria-label={`Количество ${item.name}`}
    >
      {count > 0 ? (
        <div>
          <QuantityControl
            holdToClear={holdToClear}
            name={item.name}
            value={count}
            limit={limit}
            disabled={disabled}
            plusRef={focusAction}
            onChange={(next) => {
              restoreFocus.current = next === 0;
              changeQuantity(next);
            }}
          >
            {mobile && modal
              ? `${count} за ${count * Number(item.price)} ₽`
              : count}
          </QuantityControl>
        </div>
      ) : (
        <Button
          ref={focusAction}
          type="button"
          disabled={disabled || limit <= 0}
          variant={withText ? 'contained' : 'outlined'}
          sx={withText ? priceWithText : { textTransform: 'none' }}
          aria-label={`Добавить ${item.name} в корзину за ${price}`}
          onClick={() => {
            restoreFocus.current = true;
            changeQuantity(1);
          }}
        >
          {withText ? 'В корзину за ' + price : price}
        </Button>
      )}
    </div>
  );
}
