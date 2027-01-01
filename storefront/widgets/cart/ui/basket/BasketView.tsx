import type { ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  Popover,
  SwipeableDrawer,
  Typography,
} from '@/storefront/shared/ui/PageMaterial';
import {
  CloseButton,
  SiteButton,
} from '@/storefront/shared/ui/button/SiteButton';
import { productPrice } from '@/storefront/entities/product';

const positionForms = new Intl.PluralRules('ru');
function positionLabel(count: number) {
  const form = positionForms.select(count);
  return `Итого: ${count} ${form === 'one' ? 'позиция' : form === 'few' ? 'позиции' : 'позиций'}`;
}

interface BasketAmount {
  count: number;
  amount: number;
  discounted?: boolean;
  promo?: ReactNode;
}

interface PanelProps {
  open: boolean;
  className: string;
  children: ReactNode;
  onClose: () => void;
}

interface SummaryProps extends PanelProps, BasketAmount {
  anchor?: HTMLElement | null;
  onCheckout: () => void;
}

export function BasketSummary({
  open,
  anchor,
  className,
  count,
  amount,
  discounted,
  children,
  promo,
  onClose,
  onCheckout,
}: SummaryProps) {
  return (
    <Popover
      id="simple-popover"
      className={'checkout-view ' + className}
      open={open}
      onClose={onClose}
      anchorEl={anchor}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      anchorReference={anchor ? 'anchorEl' : 'anchorPosition'}
      anchorPosition={
        anchor
          ? undefined
          : {
              top: 0,
              left: typeof window === 'undefined' ? 0 : window.innerWidth,
            }
      }
      disableAutoFocus={!!anchor}
      disableEnforceFocus={!!anchor}
      disableRestoreFocus={!!anchor}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      marginThreshold={0}
      slotProps={{ paper: { role: 'dialog', 'aria-label': 'Корзина' } }}
    >
      <div>
        {children}
        <table className="TableMini TableMiniDops">
          <tfoot>
            <tr>
              <td>{positionLabel(count)}</td>
              <td>
                <div
                  className={discounted ? 'promoInfo' : undefined}
                  aria-label={discounted ? 'Сумма до скидки' : 'Сумма заказа'}
                >
                  {productPrice(String(amount))}
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
        {promo}
        <div className="InCart">
          <SiteButton variant="checkout" disabled={!count} onClick={onCheckout}>
            Оформить заказ
          </SiteButton>
        </div>
      </div>
    </Popover>
  );
}

interface TotalProps extends BasketAmount {
  mobile: boolean;
  pickup: boolean;
  delivery: number | null;
  notice: ReactNode;
  threshold?: ReactNode;
  error?: string;
  onCheck: () => void;
}

export function CheckoutTotals({
  mobile,
  count,
  amount,
  discounted,
  promo,
  pickup,
  delivery,
  threshold,
  notice,
  error,
  onCheck,
}: TotalProps) {
  return (
    <>
      {!pickup && (
        <div className={mobile ? 'CartDelivery' : 'basketDelivery'}>
          <span>Доставка:</span>
          <span>
            {delivery === null ? '—' : productPrice(String(delivery))}
          </span>
        </div>
      )}
      {threshold}
      <div
        className={mobile ? 'CartTotal' : 'basketTotal'}
        style={{
          marginTop: mobile
            ? pickup
              ? '5.128205vw'
              : 0
            : pickup
              ? '2.166065vw'
              : '0.722022vw',
        }}
      >
        <span>{positionLabel(count)}</span>
        <div>
          <span
            aria-label={discounted ? 'Сумма до скидки' : 'Сумма заказа'}
            className={discounted ? 'promoInfo' : undefined}
          >
            {productPrice(String(amount))}
          </span>
        </div>
      </div>
      {promo}
      <span className="basketDopText">{notice}</span>
      {error && (
        <span className="story-cart-error" role="alert">
          {error}
        </span>
      )}
      <Button
        className={mobile ? 'CartOrder' : 'basketOrder'}
        variant="contained"
        disabled={!count}
        onClick={onCheck}
      >
        <span>Проверить заказ</span>
      </Button>
    </>
  );
}

interface LayoutProps {
  mobile: boolean;
  asPage?: boolean;
  children: ReactNode;
  className?: string;
}

export function CheckoutLayout({
  mobile,
  asPage,
  className = '',
  children,
}: LayoutProps) {
  const form = mobile ? (
    <div className="CartMobileContainer">
      {asPage ? (
        <h1 className="CartMobileText">Оформить заказ</h1>
      ) : (
        <h2 className="CartMobileText">Оформить заказ</h2>
      )}
      {children}
    </div>
  ) : (
    <div className="modalBasketContainer">
      <div className="basketHeader">
        {asPage ? (
          <Typography component="h1" variant="inherit">
            <span>Оформить заказ</span>
          </Typography>
        ) : (
          <Typography component="span">Оформить заказ</Typography>
        )}
      </div>
      {children}
    </div>
  );
  if (!asPage) return form;
  return (
    <main
      className={
        'checkout-view ' +
        className +
        (mobile ? ' CartMobile' : ' cart-page modalBasketMainPC')
      }
    >
      {mobile ? (
        form
      ) : (
        <div className="MuiDialog-paper">
          <div className="MuiDialogContent-root">
            <div className="modalBasketPC">{form}</div>
          </div>
        </div>
      )}
    </main>
  );
}

export function CheckoutDialog({
  mobile,
  open,
  onClose,
  className,
  children,
}: PanelProps & { mobile: boolean }) {
  return (
    <Dialog
      open={open}
      className={
        'checkout-view ' + className + (mobile ? '' : ' modalBasketMainPC')
      }
      fullScreen={mobile}
      scroll={mobile ? 'paper' : 'body'}
      onClose={onClose}
      sx={mobile ? { zIndex: (theme) => theme.zIndex.drawer - 1 } : undefined}
      slotProps={{
        paper: { 'aria-label': mobile ? 'Корзина' : 'Оформить заказ' },
      }}
    >
      <DialogContent>
        {mobile ? (
          <div className="CartMobile">
            <Button className="story-cart-back" onClick={onClose}>
              В меню
            </Button>
            {children}
          </div>
        ) : (
          <div className="modalBasketPC">
            <CloseButton className="closeButtonBasketPC" onClick={onClose} />
            {children}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface ExtrasProps extends PanelProps {
  mobile: boolean;
  onOpen?: () => void;
  onContinue: () => void;
}

export function BasketExtras({
  mobile,
  open,
  onClose,
  onOpen,
  className,
  children,
  onContinue,
}: ExtrasProps) {
  return mobile ? (
    <SwipeableDrawer
      open={open}
      anchor="bottom"
      disableSwipeToOpen
      className={'checkout-view ' + className + ' cartDopsFormMobile'}
      onClose={onClose}
      onOpen={onOpen ?? (() => {})}
      slotProps={{
        paper: { role: 'dialog', 'aria-label': 'Добавки и приборы' },
      }}
    >
      <div className="container">
        <div className="line" />
        <span className="dopsHeader">Кажется,</span>
        <span className="dopsHeader dopsHeader_2">вы кое-что забыли</span>
        <div className="dopsItems">{children}</div>
        <Button className="dopsButton" variant="contained" onClick={onContinue}>
          <span>Продолжить</span>
        </Button>
      </div>
    </SwipeableDrawer>
  ) : (
    <Dialog
      open={open}
      className={'checkout-view ' + className + ' cartDopsFormPC'}
      onClose={onClose}
      scroll="body"
      slotProps={{ paper: { 'aria-label': 'Добавки и приборы' } }}
    >
      <DialogContent>
        <CloseButton onClick={onClose} />
        <span className="dopsHeader dopsHeader_2">Кажется,</span>
        <span className="dopsHeader dopsHeader_3">вы кое-что забыли</span>
        <table className="dopsTable">
          <tbody>{children}</tbody>
        </table>
        <button type="button" className="dopsBTN" onClick={onContinue}>
          Продолжить
        </button>
      </DialogContent>
    </Dialog>
  );
}
