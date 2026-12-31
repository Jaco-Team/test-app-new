import { useEffect, useState } from 'react';
import { Button, Dialog, DialogContent, Drawer, Popover, Typography, useMediaQuery } from '@mui/material';
import { CloseButton, SiteButton } from '@stories/shared/ui/button/SiteButton';
import { useHomeMobileLayout } from '@/utils/useHomeMobileLayout';
import { isValidEmail } from '@/utils/email';
import { isSbpEnabled } from '@/utils/sbpPayment';
import { sbpPayment } from '@/utils/cartPaymentOptions';
import { productPrice } from '@stories/entities/product/model/productInfo';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import { addressLabel, type Address, type ProfileOrder } from '@stories/entities/profile/model/demo';
import { CheckoutFields, checkoutPayments, initialCheckout, type CheckoutValues, type FieldPreview } from '@stories/features/checkout/ui/home-fields/CheckoutFields';
import { AddressDialog } from '@stories/features/profile/ui/AddressDialog';
import { ReceiptEmail } from '@stories/features/checkout/ui/home-fields/ReceiptEmail';
import { CheckoutReview, type ReviewState } from '@stories/features/checkout/ui/home-confirm/CheckoutConfirm';
import { promoIssue, type Cart } from '../../model/summary';
import { BasketRows, rows } from './BasketRows';
import { BasketPromo, type PromoPreview } from './BasketPromo';
import './BasketPanel.scss';

export interface BasketPanelProps {
  initialStep?: Step;
  draft?: { fields: CheckoutValues; expired?: boolean };
  deliveryZones?: Record<number, { fee: number; threshold: number; warning?: boolean } | null>;
  promoPreview?: PromoPreview;
  reviewState?: ReviewState;
  fieldPreview?: FieldPreview;
  open: boolean;
  onClose: () => void;
  city: string;
  onCityChange: (city: string) => void;
  startCheckout?: boolean;
  asPage?: boolean;
  authenticated?: boolean;
  onRequestAuth?: () => void;
  addresses?: Address[];
  previousOrder?: ProfileOrder;
  onAddressesChange?: (addresses: Address[]) => void;
  email?: string;
  onEmailChange?: (email: string) => void;
  cart: Cart;
  onQuantityChange: (id: string, value: number) => void;
  onApplyPromo: (code: string) => boolean;
  recommendations?: ProductItem[];
  allergensUrl?: string;
}

const positionForms = new Intl.PluralRules('ru');
function positionLabel(count: number) {
  const form = positionForms.select(count);
  return `Итого: ${count} ${form === 'one' ? 'позиция' : form === 'few' ? 'позиции' : 'позиций'}`;
}

type Step = 'summary' | 'checkout' | 'email' | 'extras' | 'review';

export function BasketPanel({
  initialStep, draft, deliveryZones, promoPreview, reviewState, fieldPreview,
  open, onClose, city, onCityChange, startCheckout, asPage, cart, onQuantityChange, onApplyPromo,
  recommendations, allergensUrl, authenticated, onRequestAuth, addresses, onAddressesChange, email, onEmailChange, previousOrder,
}: BasketPanelProps) {
  const mobile = useHomeMobileLayout();
  const wide = useMediaQuery('(min-width:1200px)', { noSsr: true });
  const [step, setStep] = useState<Step>(initialStep ?? 'summary');
  const [selected, setSelected] = useState<string>();
  const [fields, setFields] = useState<CheckoutValues>(() => {
    if (draft) return draft.expired ? { ...initialCheckout, comment: draft.fields.comment } : draft.fields;
    if (!previousOrder) return initialCheckout;
    const { cafe, address, comment, change } = previousOrder;
    return {
      ...initialCheckout, pickup: !!cafe, cafe: cafe ?? '',
      address: cafe ? '' : address,
      addressId: cafe ? undefined : addresses?.find(item => addressLabel(item) === address)?.id,
      comment: comment ?? '', change: change ?? '',
      payment: cafe ? 'В кафе' : change ? 'Наличными курьеру' : '',
    };
  });
  const [error, setError] = useState('');
  const guest = !authenticated && !!onRequestAuth;
  const saved = addresses?.find((item) => item.city === city && item.id === fields.addressId);
  const zone = !fields.pickup && saved ? deliveryZones?.[saved.id] : undefined;
  const delivery = zone && cart.total < zone.threshold ? zone.fee : 0;
  const total = cart.total + delivery;

  useEffect(() => {
    if (!guest) return;
    setFields(initialCheckout);
    setStep('summary');
    setError('');
  }, [guest]);

  // В профиле могли изменить или удалить выбранный адрес, пока корзина закрыта.
  useEffect(() => {
    if (guest || fields.addressId == null) return;
    const address = saved ? addressLabel(saved) : '';
    if (address === fields.address) return;
    if (!fields.pickup) {
      setStep((current) => current === 'summary' ? current : 'checkout');
      setError('');
    }
    setFields((current) => ({
      ...current, addressId: saved?.id, address, comment: saved?.comment ?? '',
      time: current.pickup ? current.time : initialCheckout.time,
    }));
  }, [saved, fields.addressId, fields.address, fields.pickup, guest]);

  // Как в utils/sbpDefaultPayment.js. Точка доступна для выбранного адреса демопрофиля.
  useEffect(() => {
    if (!open || !authenticated || fields.pickup || fields.payment || !saved) return;
    if (!isSbpEnabled() || !isValidEmail(email)) return;
    setFields((current) => ({ ...current, payment: sbpPayment.name }));
  }, [open, authenticated, fields.pickup, fields.payment, saved, email]);

  const ruleError = promoIssue(cart.promo, cart.lines, fields.pickup);
  useEffect(() => {
    if (!ruleError) return;
    onApplyPromo('');
    setError(ruleError);
  }, [ruleError, onApplyPromo]);

  // На прямом маршруте /cart на сайте скрывается форма с 1200 px. Корзина в шапке доступна.
  if (!open || (asPage && wide)) return null;

  const product = cart.catalog.find((item) => item.id === selected);
  const checkout = asPage || mobile || startCheckout || step !== 'summary';
  const review = step === 'review';
  const edit = () => setStep('checkout');
  // Вход открывает оболочка. На маршруте /cart форма остаётся под ним.
  const requestAuth = guest ? () => {
    if (!asPage) setStep('summary');
    setError('');
    onRequestAuth();
  } : undefined;
  function close() {
    setStep('summary');
    setSelected(undefined);
    setError('');
    onClose();
  }

  function checkOrder(receiptEmail = email) {
    if (requestAuth) return requestAuth();
    const place = fields.pickup ? fields.cafe : fields.address;
    if (!place) return setError(fields.pickup ? 'Выберите кафе' : 'Укажите адрес доставки');
    if (zone === null) return setError('Не удалось определить адрес доставки. Пожалуйста, выберите адрес из списка ещё раз.');
    if (!fields.payment) return setError('Выберите способ оплаты');
    if (fields.change && Number(fields.change) < total) return setError('Сумма для сдачи меньше суммы заказа');
    setError('');
    const { paymentType } = checkoutPayments(fields);
    if (onEmailChange && paymentType && ['online', 'pay_page', 'sbp'].includes(paymentType.id)
      && !isValidEmail(receiptEmail)) {
      return setStep('email');
    }
    const rolls = cart.dishes.some(({ product }) => ['4', '10', '13', '12', '9'].includes(product.cat_id));
    setStep(rolls && (!cart.counts['17'] || !cart.counts['19']) ? 'extras' : 'review');
  }

  const shared = { cart, mobile, onChange: onQuantityChange };
  const contents = (
    <BasketRows {...shared} onSelect={setSelected} recommendations={asPage && !mobile ? undefined : recommendations}
      empty={asPage && mobile ? undefined : <div className="story-cart-empty" role="status">Пока пусто<Button autoFocus onClick={close}>В меню</Button></div>} />
  );
  const promo = <BasketPromo key={cart.promo} mobile={mobile} cart={cart} onApply={onApplyPromo}
    preview={!cart.promo ? promoPreview : undefined} pickup={fields.pickup} delivery={checkout ? delivery : 0} />;
  const amount = productPrice(String(total));
  const label = positionLabel(cart.count);
  const controls = (
    <>
      <CheckoutFields key={String(guest)} AddressEditor={AddressDialog} mobile={mobile} city={city} onCityChange={onCityChange}
        preview={fieldPreview}
        onRequestAuth={requestAuth} addresses={guest ? undefined : addresses} onAddressesChange={onAddressesChange}
        value={fields} onChange={(next) => { setFields(next); setError(''); }} />
      {mobile ? contents : <div className="basketLine" />}
      {asPage && !mobile && <div className="cart-page-items">{contents}</div>}
      {!fields.pickup && (
        <div className={mobile ? 'CartDelivery' : 'basketDelivery'}><span>Доставка:</span>
          <span>{zone === null ? '—' : productPrice(String(delivery))}</span>
        </div>
      )}
      {zone && zone.threshold > 0 && <span className="story-cart-zone">Бесплатная доставка от {productPrice(String(zone.threshold))}</span>}
      <div className={mobile ? 'CartTotal' : 'basketTotal'}>
        <span>{label}</span>
        <div>
          {(mobile || asPage) && cart.promo
            ? <span className="promoInfo" aria-label="Сумма до скидки">{productPrice(String(cart.subtotal + delivery))}</span>
            : <span aria-label="Сумма заказа">{amount}</span>}
        </div>
      </div>
      {(mobile || asPage) && promo}
      <span className="basketDopText">
        {fields.pickup
          ? (new Date().getHours() >= 21 ? 'Заказы на самовывоз выдаются до 22:00' : '')
          : zone?.warning ? 'Уважаемые клиенты! Из-за перебоев в работе мобильного интернета возможны задержки в доставке заказов. Благодарим за понимание.'
            : 'Уважаемые клиенты, на сайте указано приблизительное время готовности заказа и доставки. В зависимости от ситуации на дорогах время доставки может быть увеличено. Благодарим за понимание!'}
      </span>
      {error && <span className="story-cart-error" role="alert">{error}</span>}
      <Button className={mobile ? 'CartOrder' : 'basketOrder'} variant="contained"
        disabled={!cart.count} onClick={() => checkOrder()}>
        <span>Проверить заказ</span>
      </Button>
    </>
  );
  const extras = rows([...cart.utensils, ...cart.sauces], shared);
  const proceed = () => {
    if (fields.change && Number(fields.change) < total) {
      edit();
      setError('Сумма для сдачи меньше суммы заказа');
    } else setStep('review');
  };

  return (
    <>
      {!checkout && (
        <Popover id="simple-popover" className="story-cart" open onClose={close}
          anchorReference="anchorPosition" anchorPosition={{ top: 0, left: window.innerWidth }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }} marginThreshold={0}
          slotProps={{ paper: { role: 'dialog', 'aria-label': 'Корзина' } }}>
          <div>
            {contents}
            <table className="TableMini TableMiniDops">
              <tfoot><tr><td>{label}</td><td>
                <div className={cart.promo ? 'promoInfo' : undefined}
                  aria-label={cart.promo ? 'Сумма до скидки' : 'Сумма заказа'}>
                  {productPrice(String(cart.subtotal))}
                </div>
              </td></tr></tfoot>
            </table>
            {promo}
            <div className="InCart">
              <SiteButton variant="checkout" disabled={!cart.count} onClick={edit}>Оформить заказ</SiteButton>
            </div>
          </div>
        </Popover>
      )}

      {asPage && (
        <main className={mobile ? 'story-cart CartMobile' : 'story-cart cart-page modalBasketMainPC'}>
          {mobile ? (
            <div className="CartMobileContainer">
              <div className="CartMobileText">Оформить заказ</div>
              {controls}
            </div>
          ) : (
            <div className="MuiDialog-paper">
              <div className="MuiDialogContent-root">
                <div className="modalBasketPC">
                  <div className="modalBasketContainer">
                    <div className="basketHeader"><Typography component="h1" variant="inherit"><span>Оформить заказ</span></Typography></div>
                    {controls}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}
      {!asPage && checkout && !review && (mobile || step !== 'extras') && (
        <Dialog open className={mobile ? 'story-cart' : 'story-cart modalBasketMainPC'} fullScreen={mobile}
          scroll={mobile ? 'paper' : 'body'} onClose={close}
          sx={mobile ? { zIndex: (theme) => theme.zIndex.drawer - 1 } : undefined}
          slotProps={{ paper: { 'aria-label': mobile ? 'Корзина' : 'Оформить заказ' } }}>
          <DialogContent>
            {mobile ? (
              <div className="CartMobile">
                <Button className="story-cart-back" onClick={close}>В меню</Button>
                <div className="CartMobileContainer">
                  <div className="CartMobileText">Оформить заказ</div>
                  {controls}
                </div>
              </div>
            ) : (
              <div className="modalBasketPC">
                <CloseButton className="closeButtonBasketPC" onClick={close} />
                <div className="modalBasketContainer">
                  <div className="basketHeader"><Typography component="span">Оформить заказ</Typography></div>
                  {controls}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {step === 'email' && (
        <ReceiptEmail mobile={mobile} email={email} onClose={edit} onSave={(next) => {
          onEmailChange?.(next);
          checkOrder(next);
        }} />
      )}

      {step === 'extras' && (mobile ? (
        <Drawer open anchor="bottom" className="story-cart cartDopsFormMobile" onClose={edit}
          slotProps={{ paper: { role: 'dialog', 'aria-label': 'Добавки и приборы' } }}>
          <div className="container">
            <div className="line" />
            <span className="dopsHeader">Кажется,</span>
            <span className="dopsHeader dopsHeader_2">вы кое-что забыли</span>
            <div className="dopsItems">{extras}</div>
            <Button className="dopsButton" variant="contained" onClick={proceed}><span>Продолжить</span></Button>
          </div>
        </Drawer>
      ) : (
        <Dialog open className="story-cart cartDopsFormPC" onClose={edit} scroll="body"
          slotProps={{ paper: { 'aria-label': 'Добавки и приборы' } }}>
          <DialogContent>
            <CloseButton onClick={edit} />
            <span className="dopsHeader dopsHeader_2">Кажется,</span>
            <span className="dopsHeader dopsHeader_3">вы кое-что забыли</span>
            <table className="dopsTable"><tbody>{extras}</tbody></table>
            <button type="button" className="dopsBTN" onClick={proceed}>Продолжить</button>
          </DialogContent>
        </Dialog>
      ))}

      {review && (
        <CheckoutReview mobile={mobile} city={city} fields={fields}
          lines={cart.lines} total={total} discount={cart.discount} promo={cart.promo}
          onBack={edit} onFinish={close} state={reviewState} />
      )}
      {product && (
        <ProductModal isOpen product={product} onClose={() => setSelected(undefined)}
          onQuantityChange={(value) => onQuantityChange(product.id, value)}
          catalog={cart.catalog} allergensUrl={allergensUrl} onProductQuantityChange={onQuantityChange} />
      )}
    </>
  );
}
