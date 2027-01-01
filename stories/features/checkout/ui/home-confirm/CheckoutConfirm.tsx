import { useEffect, useState } from 'react';
import {
  OrderReview,
  ReviewDialog,
} from '@/storefront/features/checkout/ui/home-confirm/OrderReview';
import { BlockingLoader } from '@/storefront/shared/ui/blocking-loader/BlockingLoader';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import type { ProductItem } from '@/storefront/entities/product';
import { CheckoutMap } from '../home-fields/CheckoutMap';
import { OrderPayment } from '../payment/OrderPayment';
import './CheckoutConfirm.scss';

export type ReviewState =
  | 'ready'
  | 'waiting-map'
  | 'expired'
  | 'cutoff'
  | 'rejected'
  | 'pending'
  | 'success';

interface CheckoutConfirmProps {
  state?: ReviewState;
  promo?: string;
  onFinish?: () => void;
  mobile: boolean;
  city: string;
  fields: {
    pickup: boolean;
    address: string;
    cafe: string;
    time: string;
    payment: string;
    change: string;
    comment: string;
  };
  lines: {
    product: ProductItem;
    quantity: number;
    subtotal: number;
    locked?: boolean;
  }[];
  total: number;
  discount: number;
  onBack: () => void;
}

export function CheckoutConfirm({
  mobile,
  city,
  fields,
  lines,
  total,
  discount,
  onBack,
  onFinish = onBack,
  promo,
  state = 'ready',
}: CheckoutConfirmProps) {
  const [stage, setStage] = useState(state);
  const { pickup, address, cafe, time, payment, change, comment } = fields;
  const [pay, setPay] = useState(false);
  const [started] = useState(Date.now);
  useEffect(() => {
    if (pay || stage !== 'ready') return;
    // Витрина использует дневной снимок. В отдельном примере часы доведены до 21:35.
    const timer = window.setTimeout(
      onBack,
      Math.max(0, started + 600000 - Date.now())
    );
    return () => window.clearTimeout(timer);
  }, [started, onBack, stage, pay]);
  useEffect(() => {
    if (stage !== 'pending') return;
    const timer = window.setTimeout(() => {
      if (/СБП|Картой|на сайте/i.test(payment)) {
        setPay(true);
        setStage('ready');
      } else setStage('success');
    }, 750);
    return () => window.clearTimeout(timer);
  }, [stage, payment]);
  if (pay)
    return (
      <OrderPayment
        mobile={mobile}
        orderId={44129}
        start={payment.includes('СБП') ? 'sbp' : 'loading'}
        onBack={() => setPay(false)}
        onFinish={onFinish}
      />
    );
  if (stage === 'expired')
    return (
      <ModalAlert
        message="Проверка заказа истекла. Проверьте заказ ещё раз."
        onClose={onBack}
      />
    );
  if (stage === 'cutoff')
    return (
      <ModalAlert
        message="Сегодня заказы больше не принимаются!"
        onClose={onBack}
      />
    );
  if (stage === 'success')
    return (
      <ModalAlert success message="Заказ №44129 оформлен." onClose={onFinish} />
    );
  const destination = pickup ? cafe : address;
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const delivery = Math.max(
    0,
    total + discount - lines.reduce((sum, line) => sum + line.subtotal, 0)
  );
  const cash = /налич/i.test(payment)
    ? Number(change.replace(/[\s₽]/g, ''))
    : 0;

  const planned = Boolean(time && time !== 'В ближайшее время');

  return (
    <>
      {stage === 'pending' && <BlockingLoader label="Оформляем заказ" />}
      {stage === 'rejected' && (
        <ModalAlert
          message="Проверьте данные заказа и попробуйте ещё раз."
          onClose={onBack}
        />
      )}
      <OrderReview
        mobile={mobile}
        pickup={pickup}
        count={count}
        total={total}
        delivery={delivery}
        promo={promo}
        discount={discount}
        payment={payment}
        cash={cash}
        comment={comment}
        destination={
          destination.includes(city)
            ? destination
            : [city, destination].filter(Boolean).join(', ')
        }
        time={planned ? time : pickup ? 'Через 20 минут' : 'Через 45 минут'}
        planned={planned}
        map={
          <CheckoutMap
            city={city}
            cafe={pickup ? cafe : undefined}
            address={pickup ? undefined : address}
            state={stage === 'waiting-map' ? 'loading' : 'ready'}
          />
        }
        lines={lines.map(({ product, quantity, subtotal }) => ({
          name: product.name,
          quantity,
          subtotal,
        }))}
        disabled={stage !== 'ready'}
        onConfirm={() => setStage('pending')}
        onBack={onBack}
      />
    </>
  );
}

export function CheckoutReview(props: CheckoutConfirmProps) {
  return (
    <ReviewDialog
      open
      mobile={props.mobile}
      className="home-review"
      onClose={props.onBack}
    >
      <CheckoutConfirm {...props} />
    </ReviewDialog>
  );
}
