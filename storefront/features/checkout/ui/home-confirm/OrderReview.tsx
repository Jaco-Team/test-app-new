import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  SwipeableDrawer,
} from '@/storefront/shared/ui/PageMaterial';
import {
  SiteButton,
  CloseButton,
} from '@/storefront/shared/ui/button/SiteButton';
import { CheckAuthMobile } from '@/storefront/shared/ui/icons/auth';
import { Cloud, TimeConfirm } from '@/storefront/shared/ui/icons/cart';
import { productPrice } from '@/storefront/entities/product';

interface OrderReviewProps {
  mobile: boolean;
  pickup: boolean;
  title?: string;
  destination: string;
  time: string;
  planned: boolean;
  map: ReactNode;
  lines: { name: string; quantity: number; subtotal: number }[];
  count: number;
  total: number;
  delivery: number;
  discount?: number;
  promo?: string;
  cash?: number;
  payment?: string;
  comment?: string;
  paymentWidget?: ReactNode;
  disabled?: boolean;
  onConfirm?: () => void;
  onBack?: () => void;
}

const positionForms = new Intl.PluralRules('ru');
const price = (amount: number) => productPrice(String(amount));

export function OrderReview({
  mobile,
  pickup,
  title = 'Состав заказа',
  destination,
  time,
  planned,
  map,
  lines,
  count,
  total,
  delivery,
  discount = 0,
  promo,
  cash = 0,
  payment,
  comment,
  paymentWidget,
  disabled,
  onConfirm,
  onBack,
}: OrderReviewProps) {
  const form = positionForms.select(count);
  const position =
    form === 'one' ? 'позиция' : form === 'few' ? 'позиции' : 'позиций';
  const header = (
    <>
      {mobile && <div className="line" />}
      <div role="heading" aria-level={2} className="confirmHeader">
        <span>{title}</span>
      </div>
      {map}
      <div className="confirmAddr">
        <span>{pickup ? 'Приготовим по адресу' : 'Доставим по адресу'}</span>
        <span>{destination}</span>
      </div>
      <span className="confirmTime">{time}</span>
      {!pickup && planned && (
        <div className="confirmMessage">
          <TimeConfirm aria-hidden="true" style={{ fill: '#fff' }} />
          <span>
            Пожалуйста, будьте по адресу в указанный промежуток времени.
          </span>
        </div>
      )}
      {!pickup && (
        <div className="confirmMessage">
          <Cloud aria-hidden="true" />
          <span>
            Из-за погодных условий сегодня курьер может ехать дольше, чем
            обычно.
          </span>
        </div>
      )}
      <div className="cofirmDivider" />
    </>
  );
  const items = (
    <div className="cofirmTable" role="list" aria-label="Блюда и дополнения">
      {lines.map(({ name, quantity, subtotal }, index) => (
        <div key={index} role="listitem">
          <span>{name}</span>
          <span aria-label={`Количество ${quantity}`}>{quantity}</span>
          <span>{price(subtotal)}</span>
        </div>
      ))}
    </div>
  );
  const footer = (
    <>
      <div className="cofirmDivider" />
      {!pickup && (
        <div className="confirmDelivery">
          <span>Доставка</span>
          <span>{price(delivery)}</span>
        </div>
      )}
      {discount > 0 && (
        <div className="confirmDelivery">
          <span>Скидка по промокоду</span>
          <span>−{price(discount)}</span>
        </div>
      )}
      <div className="confirmTotal">
        <span>
          Итого {count} {position}
        </span>
        <span>
          <output aria-label="Сумма заказа">{price(total)}</output>
        </span>
      </div>
      {payment && (
        <div className="confirmPromo promo">
          <CheckAuthMobile aria-hidden="true" />
          <span>{payment}</span>
        </div>
      )}
      {promo && (
        <div className="confirmPromo promo">
          <CheckAuthMobile aria-hidden="true" />
          <span>Применили промокод {promo}</span>
        </div>
      )}
      {cash > 0 && (
        <div className="confirmPromo promo">
          <CheckAuthMobile aria-hidden="true" />
          <span>Сдача с {price(cash)}</span>
        </div>
      )}
      {!pickup && comment?.trim() && (
        <div className="confirmPromo review-comment">
          <span>{comment}</span>
        </div>
      )}
      {paymentWidget}
      {onConfirm && (
        <button
          type="button"
          className="confirmBTN"
          disabled={disabled || !lines.length}
          onClick={onConfirm}
        >
          Подтвердить заказ
        </button>
      )}
      {onBack && (
        <SiteButton variant="text" disabled={disabled} onClick={onBack}>
          Изменить заказ
        </SiteButton>
      )}
    </>
  );

  // Платёжный виджет сам управляет высотой, его контейнер не должен перемонтироваться при смене статуса.
  const content = paymentWidget ? (
    <>
      {header}
      {items}
      {footer}
    </>
  ) : (
    <>
      <div className="confirmHeaderBlock">{header}</div>
      <div className="confirmScroll">{items}</div>
      <div className="confirmFooter">{footer}</div>
    </>
  );
  return mobile ? <div className="container">{content}</div> : content;
}

interface DialogProps {
  open: boolean;
  mobile: boolean;
  title?: string;
  className?: string;
  online?: boolean;
  sbp?: boolean;
  children: ReactNode;
  onClose: () => void;
  onOpen?: () => void;
}

export function ReviewDialog({
  open,
  mobile,
  title = 'Состав заказа',
  className = '',
  online,
  sbp,
  children,
  onClose,
  onOpen,
}: DialogProps) {
  const paper = { 'aria-label': title };
  const layout = mobile ? 'cartConfirmFormMobile' : 'cartConfirmFormPC';
  const classes =
    'checkout-review ' +
    className +
    ' ' +
    layout +
    (online ? '' : '_cash') +
    (mobile && sbp ? ' cartConfirmFormMobile_sbp' : '');
  return mobile ? (
    <SwipeableDrawer
      open={open}
      anchor="bottom"
      className={classes}
      disableSwipeToOpen
      onClose={onClose}
      onOpen={onOpen ?? (() => {})}
      slotProps={{ paper: { ...paper, role: 'dialog' } }}
    >
      {children}
    </SwipeableDrawer>
  ) : (
    <Dialog
      open={open}
      className={classes}
      onClose={onClose}
      slotProps={{ paper }}
      scroll="body"
    >
      <DialogContent>
        <CloseButton onClick={onClose} />
        {children}
      </DialogContent>
    </Dialog>
  );
}
