import { useEffect, useState } from 'react';
import { EmptyBasket } from '@/storefront/widgets/cart/ui/basket/BasketContents';
import {
  BasketSummary,
  CheckoutLayout,
  CheckoutDialog,
  CheckoutTotals,
  BasketExtras,
} from '@/storefront/widgets/cart/ui/basket/BasketView';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { isValidEmail } from '@/storefront/shared/lib/email';
import { isSbpEnabled } from '@/storefront/shared/lib/sbpEnabled';
import { sbpPayment } from '@/storefront/shared/lib/cartPaymentOptions';
import { productPrice, type ProductItem } from '@/storefront/entities/product';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import {
  addressLabel,
  type Address,
  type ProfileOrder,
} from '@stories/entities/profile/model/demo';
import {
  CheckoutFields,
  checkoutPayments,
  initialCheckout,
  type CheckoutValues,
  type FieldPreview,
} from '@stories/features/checkout/ui/home-fields/CheckoutFields';
import { AddressDialog } from '@stories/features/profile/ui/AddressDialog';
import { ReceiptEmail } from '@stories/features/checkout/ui/home-fields/ReceiptEmail';
import {
  CheckoutReview,
  type ReviewState,
} from '@stories/features/checkout/ui/home-confirm/CheckoutConfirm';
import { promoIssue, type Cart } from '../../model/summary';
import { BasketRows, rows } from './BasketRows';
import { BasketPromo, type PromoPreview } from './BasketPromo';
import './BasketPanel.scss';

export interface BasketPanelProps {
  initialStep?: Step;
  draft?: { fields: CheckoutValues; expired?: boolean };
  deliveryZones?: Record<
    number,
    { fee: number; threshold: number; warning?: boolean } | null
  >;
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

type Step = 'summary' | 'checkout' | 'email' | 'extras' | 'review';

export function BasketPanel({
  initialStep,
  draft,
  deliveryZones,
  promoPreview,
  reviewState,
  fieldPreview,
  open,
  onClose,
  city,
  onCityChange,
  startCheckout,
  asPage,
  cart,
  onQuantityChange,
  onApplyPromo,
  recommendations,
  allergensUrl,
  authenticated,
  onRequestAuth,
  addresses,
  onAddressesChange,
  email,
  onEmailChange,
  previousOrder,
}: BasketPanelProps) {
  const mobile = useHomeMobileLayout();
  const guest = !authenticated && !!onRequestAuth;
  const [wasGuest, setWasGuest] = useState(guest);
  const [step, setStep] = useState<Step>(
    guest ? 'summary' : (initialStep ?? 'summary')
  );
  const [selected, setSelected] = useState<string>();
  const [fields, setFields] = useState<CheckoutValues>(() => {
    if (guest) return initialCheckout;
    if (draft)
      return draft.expired
        ? { ...initialCheckout, comment: draft.fields.comment }
        : draft.fields;
    if (!previousOrder) return initialCheckout;
    const { cafe, address, comment, change } = previousOrder;
    return {
      ...initialCheckout,
      pickup: !!cafe,
      cafe: cafe ?? '',
      address: cafe ? '' : address,
      addressId: cafe
        ? undefined
        : addresses?.find((item) => addressLabel(item) === address)?.id,
      comment: comment ?? '',
      change: change ?? '',
      payment: cafe ? 'В кафе' : change ? 'Наличными курьеру' : '',
    };
  });
  const [error, setError] = useState('');
  const saved = addresses?.find(
    (item) => item.city === city && item.id === fields.addressId
  );
  const zone = !fields.pickup && saved ? deliveryZones?.[saved.id] : undefined;
  const delivery = zone && cart.total < zone.threshold ? zone.fee : 0;
  const total = cart.total + delivery;

  if (wasGuest !== guest) {
    setWasGuest(guest);
    if (guest) {
      setFields(initialCheckout);
      setStep('summary');
      setError('');
    }
  }

  // В профиле могли изменить или удалить выбранный адрес, пока корзина закрыта.
  const address = saved ? addressLabel(saved) : '';
  if (
    !guest &&
    fields.addressId != null &&
    (!saved || fields.address !== address)
  ) {
    if (!fields.pickup) {
      if (step !== 'summary') setStep('checkout');
      setError('');
    }
    setFields({
      ...fields,
      addressId: saved?.id,
      address,
      comment: saved?.comment ?? '',
      time: fields.pickup ? fields.time : initialCheckout.time,
    });
  } else if (
    open &&
    authenticated &&
    !fields.pickup &&
    !fields.payment &&
    saved &&
    isSbpEnabled() &&
    isValidEmail(email)
  ) {
    setFields({ ...fields, payment: sbpPayment.name });
  }

  const ruleError = promoIssue(cart.promo, cart.lines, fields.pickup);
  if (ruleError && ruleError !== error) setError(ruleError);
  useEffect(() => {
    if (ruleError) onApplyPromo('');
  }, [ruleError, onApplyPromo]);

  if (!open) return null;

  const product = cart.catalog.find((item) => item.id === selected);
  const checkout = asPage || mobile || startCheckout || step !== 'summary';
  const review = step === 'review';
  const edit = () => setStep('checkout');
  // Вход открывает оболочка. На маршруте /cart форма остаётся под ним.
  const requestAuth = guest
    ? () => {
        if (!asPage) setStep('summary');
        setError('');
        onRequestAuth();
      }
    : undefined;
  function close() {
    setStep('summary');
    setSelected(undefined);
    setError('');
    onClose();
  }

  function checkOrder(receiptEmail = email) {
    if (requestAuth) return requestAuth();
    const place = fields.pickup ? fields.cafe : fields.address;
    if (!place)
      return setError(
        fields.pickup ? 'Выберите кафе' : 'Укажите адрес доставки'
      );
    if (zone === null)
      return setError(
        'Не удалось определить адрес доставки. Пожалуйста, выберите адрес из списка ещё раз.'
      );
    if (!fields.payment) return setError('Выберите способ оплаты');
    if (fields.change && Number(fields.change) < total)
      return setError('Сумма для сдачи меньше суммы заказа');
    setError('');
    const { paymentType } = checkoutPayments(fields);
    if (
      onEmailChange &&
      paymentType &&
      ['online', 'pay_page', 'sbp'].includes(paymentType.id) &&
      !isValidEmail(receiptEmail)
    ) {
      return setStep('email');
    }
    const rolls = cart.dishes.some(({ product }) =>
      ['4', '10', '13', '12', '9'].includes(product.cat_id)
    );
    setStep(
      rolls && (!cart.counts['17'] || !cart.counts['19']) ? 'extras' : 'review'
    );
  }

  const shared = { cart, mobile, onChange: onQuantityChange };
  const contents = (
    <BasketRows
      {...shared}
      onSelect={setSelected}
      recommendations={asPage && !mobile ? undefined : recommendations}
      empty={
        asPage && mobile ? undefined : (
          <EmptyBasket focus={!asPage} onReturn={close} />
        )
      }
    />
  );
  const promo = (
    <BasketPromo
      key={cart.promo}
      mobile={mobile}
      cart={cart}
      onApply={onApplyPromo}
      preview={!cart.promo ? promoPreview : undefined}
      pickup={fields.pickup}
      delivery={checkout ? delivery : 0}
    />
  );
  const discounted = Boolean((mobile || asPage) && cart.promo);
  const controls = (
    <>
      <CheckoutFields
        key={String(guest)}
        AddressEditor={AddressDialog}
        mobile={mobile}
        city={city}
        onCityChange={onCityChange}
        preview={fieldPreview}
        onRequestAuth={requestAuth}
        addresses={guest ? undefined : addresses}
        onAddressesChange={onAddressesChange}
        value={fields}
        onChange={(next) => {
          setFields(next);
          setError('');
        }}
      />
      {mobile ? contents : <div className="basketLine" />}
      {asPage && !mobile && <div className="cart-page-items">{contents}</div>}
      <CheckoutTotals
        mobile={mobile}
        pickup={fields.pickup}
        count={cart.count}
        discounted={discounted}
        delivery={zone === null ? null : delivery}
        amount={discounted ? cart.subtotal + delivery : total}
        threshold={
          zone &&
          zone.threshold > 0 && (
            <span className="story-cart-zone">
              Бесплатная доставка от {productPrice(String(zone.threshold))}
            </span>
          )
        }
        promo={(mobile || asPage) && promo}
        error={error}
        onCheck={() => checkOrder()}
        notice={
          fields.pickup
            ? new Date().getHours() >= 21
              ? 'Заказы на самовывоз выдаются до 22:00'
              : ''
            : zone?.warning
              ? 'Уважаемые клиенты! Из-за перебоев в работе мобильного интернета возможны задержки в доставке заказов. Благодарим за понимание.'
              : 'Уважаемые клиенты, на сайте указано приблизительное время готовности заказа и доставки. В зависимости от ситуации на дорогах время доставки может быть увеличено. Благодарим за понимание!'
        }
      />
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
        <BasketSummary
          className="story-cart"
          open
          onClose={close}
          count={cart.count}
          amount={cart.subtotal}
          discounted={Boolean(cart.promo)}
          promo={promo}
          onCheckout={edit}
        >
          {contents}
        </BasketSummary>
      )}
      {asPage && (
        <CheckoutLayout className="story-cart" mobile={mobile} asPage>
          {controls}
        </CheckoutLayout>
      )}
      {!asPage && checkout && !review && (mobile || step !== 'extras') && (
        <CheckoutDialog
          open
          mobile={mobile}
          className="story-cart"
          onClose={close}
        >
          <CheckoutLayout mobile={mobile}>{controls}</CheckoutLayout>
        </CheckoutDialog>
      )}

      {step === 'email' && (
        <ReceiptEmail
          mobile={mobile}
          email={email}
          onClose={edit}
          onSave={(next) => {
            onEmailChange?.(next);
            checkOrder(next);
          }}
        />
      )}

      {step === 'extras' && (
        <BasketExtras
          mobile={mobile}
          open
          onClose={edit}
          className="story-cart"
          onContinue={proceed}
        >
          {extras}
        </BasketExtras>
      )}

      {review && (
        <CheckoutReview
          mobile={mobile}
          city={city}
          fields={fields}
          lines={cart.lines}
          total={total}
          discount={cart.discount}
          promo={cart.promo}
          onBack={edit}
          onFinish={close}
          state={reviewState}
        />
      )}
      {product && (
        <ProductModal
          isOpen
          product={product}
          onClose={() => setSelected(undefined)}
          onQuantityChange={(value) => onQuantityChange(product.id, value)}
          catalog={cart.catalog}
          allergensUrl={allergensUrl}
          onProductQuantityChange={onQuantityChange}
        />
      )}
    </>
  );
}
