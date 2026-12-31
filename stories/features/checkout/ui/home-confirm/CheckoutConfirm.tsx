import { useEffect, useState } from 'react';
import { Dialog, DialogContent, Drawer } from '@mui/material';
import { SiteButton } from '@stories/shared/ui/button/SiteButton';
import { BlockingLoader } from '@stories/shared/ui/blocking-loader/BlockingLoader';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { CheckAuthMobile, Cloud, TimeConfirm } from '@/ui/Icons';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import { productPrice } from '@stories/entities/product/model/productInfo';
import { CheckoutMap } from '../home-fields/CheckoutMap';
import { OrderPayment } from '../payment/OrderPayment';
import './CheckoutConfirm.scss';

export type ReviewState = 'ready' | 'waiting-map' | 'expired' | 'cutoff' | 'rejected' | 'pending' | 'success';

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
  lines: { product: ProductItem; quantity: number; subtotal: number; locked?: boolean }[];
  total: number;
  discount: number;
  onBack: () => void;
}

const positionForms = new Intl.PluralRules('ru');
const price = (amount: number) => productPrice(String(amount));

export function CheckoutConfirm({ mobile, city, fields, lines, total, discount, onBack, onFinish = onBack, promo, state = 'ready' }: CheckoutConfirmProps) {
  const [stage, setStage] = useState(state);
  const { pickup, address, cafe, time, payment, change, comment } = fields;
  const [pay, setPay] = useState(false);
  const [started] = useState(Date.now);
  useEffect(() => {
    if (pay || stage !== 'ready') return;
    // Витрина использует дневной снимок. В отдельном примере часы доведены до 21:35.
    const timer = window.setTimeout(onBack, Math.max(0, started + 600000 - Date.now()));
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
  if (pay) return <OrderPayment mobile={mobile} orderId={44129}
    start={payment.includes('СБП') ? 'sbp' : 'loading'} onBack={() => setPay(false)} onFinish={onFinish} />;
  if (stage === 'expired') return <ModalAlert message="Проверка заказа истекла. Проверьте заказ ещё раз." onClose={onBack} />;
  if (stage === 'cutoff') return <ModalAlert message="Сегодня заказы больше не принимаются!" onClose={onBack} />;
  if (stage === 'success') return <ModalAlert success message="Заказ №44129 оформлен." onClose={onFinish} />;
  const destination = pickup ? cafe : address;
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const position = { one: 'позиция', few: 'позиции', many: 'позиций' }[positionForms.select(count)] ?? 'позиций';
  const delivery = Math.max(0, total + discount - lines.reduce((sum, line) => sum + line.subtotal, 0));
  const cash = /налич/i.test(payment) ? Number(change.replace(/[\s₽]/g, '')) : 0;

  const confirmation = (
    <>
      {stage === 'pending' && <BlockingLoader label="Оформляем заказ" />}
      {stage === 'rejected' && <ModalAlert message="Проверьте данные заказа и попробуйте ещё раз." onClose={onBack} />}
      <div className="confirmHeaderBlock">
        {mobile && <div className="line" />}
        <h2 className="confirmHeader"><span>Состав заказа</span></h2>
        <CheckoutMap city={city} cafe={pickup ? cafe : undefined} address={pickup ? undefined : address}
          state={stage === 'waiting-map' ? 'loading' : 'ready'} />
        <div className="confirmAddr">
          <span>{pickup ? 'Приготовим по адресу' : 'Доставим по адресу'}</span>
          <span>{destination.includes(city) ? destination : [city, destination].filter(Boolean).join(', ')}</span>
        </div>
        <span className="confirmTime">{time && time !== 'В ближайшее время' ? time : pickup ? 'Через 20 минут' : 'Через 45 минут'}</span>
        {!pickup && time && time !== 'В ближайшее время' && (
          <div className="confirmMessage">
            <TimeConfirm aria-hidden="true" style={{ fill: '#fff' }} />
            <span>Пожалуйста, будьте по адресу в указанный промежуток времени.</span>
          </div>
        )}
        {!pickup && (
          <div className="confirmMessage">
            <Cloud aria-hidden="true" />
            <span>Из-за погодных условий сегодня курьер может ехать дольше, чем обычно.</span>
          </div>
        )}
        <div className="cofirmDivider" />
      </div>
      <div className="confirmScroll">
        <div className="cofirmTable" role="list" aria-label="Блюда и дополнения">
          {lines.map(({ product, quantity, subtotal, locked }) => (
            <div key={product.id + (locked ? '-promo' : '')} role="listitem">
              <span>{product.name}</span>
              <span aria-label={`Количество ${quantity}`}>{quantity}</span>
              <span>{price(subtotal)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="confirmFooter">
        <div className="cofirmDivider" />
        {!pickup && (
          <div className="confirmDelivery"><span>Доставка</span><span>{price(delivery)}</span></div>
        )}
        {discount > 0 && (
          <div className="confirmDelivery"><span>Скидка по промокоду</span><span>−{price(discount)}</span></div>
        )}
        <div className="confirmTotal">
          <span>Итого {count} {position}</span>
          <span><output aria-label="Сумма заказа">{price(total)}</output></span>
        </div>
        <div className="confirmPromo promo">
          <CheckAuthMobile aria-hidden="true" /><span>{payment}</span>
        </div>
        {promo && <div className="confirmPromo promo">
          <CheckAuthMobile aria-hidden="true" /><span>Применили промокод {promo}</span>
        </div>}
        {cash > 0 && (
          <div className="confirmPromo promo">
            <CheckAuthMobile aria-hidden="true" /><span>Сдача с {price(cash)}</span>
          </div>
        )}
        {!pickup && comment.trim() && <div className="confirmPromo review-comment"><span>{comment}</span></div>}
        <button type="button" className="confirmBTN" disabled={stage !== 'ready' || !lines.length}
          onClick={() => setStage('pending')}>Подтвердить заказ</button>
        <SiteButton variant="text" onClick={onBack}>Изменить заказ</SiteButton>
      </div>
    </>
  );

  return mobile ? <div className="container">{confirmation}</div> : confirmation;
}

export function CheckoutReview(props: CheckoutConfirmProps) {
  const paper = { 'aria-label': 'Состав заказа' };
  return props.mobile ? (
    <Drawer open anchor="bottom" className="home-review cartConfirmFormMobile_cash" onClose={props.onBack}
      slotProps={{ paper: { ...paper, role: 'dialog' } }}><CheckoutConfirm {...props} /></Drawer>
  ) : (
    <Dialog open className="home-review cartConfirmFormPC_cash" onClose={props.onBack} slotProps={{ paper }}>
      <DialogContent><CheckoutConfirm {...props} /></DialogContent>
    </Dialog>
  );
}
