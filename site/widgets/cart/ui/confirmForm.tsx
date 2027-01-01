import { checkoutAmounts } from '@/storefront/entities/cart';
import {
  CardPayment,
  SbpPayment,
} from '@/storefront/features/checkout/ui/payment/PaymentConfirmation';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

import {
  useCartStore,
  useHeaderStoreNew,
  useCitiesStore,
  useProfileStore,
} from '@/site/entities/session';

import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import {
  OrderReview,
  ReviewDialog,
} from '@/storefront/features/checkout/ui/home-confirm/OrderReview';
import { roboto } from '@/storefront/shared/ui/Font';

import dynamic from 'next/dynamic';
import PaidOrderStatus from './paidOrderStatus';
import CardPaymentPreflight from './cardPaymentPreflight';

import {
  buildPurchasePayload,
  reachGoal,
  trackPurchase,
} from '@/site/shared/analytics/metrika';
import { withOrderEventLock } from '@/site/shared/analytics/orderEvent';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import {
  isOrderCutoffReached,
  orderCityTime,
} from '@/site/shared/lib/orderCityTime';

const confirmOrderTitle = 'Проверьте заказ';
const CartConfirmMap = dynamic(() => import('./cartConfirmMap'), {
  ssr: false,
});

export default function ConfirmForm({ isCartPage = false }) {
  const { push } = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const paidConfirmationState = useCartStore(
    (state) => state.paidConfirmationState
  );
  const cardPreflightState = useCartStore((state) => state.cardPreflightState);
  const closeConfirmation = () => {
    if (submitting) return;
    const store = useCartStore.getState();
    store.setConfirmForm(false);
    const pending = store.pendingPaidOrder;
    const current = store.checkNewOrder?.order;
    if (
      (store.typePay?.id === 'online' || store.typePay?.id === 'sbp') &&
      pending &&
      pending.pointId === Number(current?.point_id) &&
      pending.orderId === Number(current?.order_id) &&
      store.paidConfirmationState !== 'idle'
    )
      void push(`/${pending.city}/zakazy`);
  };
  useEffect(
    () => () => {
      const store = useCartStore.getState();
      store.cancelCardPayment();
      store.resetCardPreflight();
    },
    []
  );
  const isMobileConfirm = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );

  const [getOrderList, revision] = useProfileStore((state) => [
    state.getOrderList,
    state.sessionRevision,
  ]);
  const currentSession = () =>
    revision === useProfileStore.getState().sessionRevision;

  const [token, showLoad, setActiveModalAlert] = useHeaderStoreNew((state) => [
    state?.token,
    state?.showLoad,
    state.setActiveModalAlert,
  ]);

  const [thisCity, thisCityRu] = useCitiesStore((state) => [
    state.thisCity,
    state.thisCityRu,
  ]);

  const [sbpPaymentState, sbpPaymentUrl, startSbpRedirect] = useCartStore(
    (state) => [
      state.sbpPaymentState,
      state.sbpPaymentUrl,
      state.startSbpRedirect,
    ]
  );

  const [
    trueOrderCash,
    openConfirmForm,
    setConfirmForm,
    itemsCount,
    typePay,
    typeOrder,
    clearCartData,
    checkoutCart,
    setPayForm,
    setActiveModalBasket,
    checkNewOrder,
    orderAddr,
    itemsOffDops,
    dopListCart,
    allPrice,
    checkPromo,
    free_drive,
    dateTimeOrder,
  ] = useCartStore((state) => {
    return [
      state.trueOrderCash,
      state.openConfirmForm,
      state.setConfirmForm,
      state.itemsCount,
      state.typePay,
      state.typeOrder,
      state.clearCartData,
      state.checkoutCart,
      state.setPayForm,
      state.setActiveModalBasket,
      state.checkNewOrder,
      state.orderAddr,
      state.itemsOffDops,
      state.dopListCart,
      state.allPrice,
      state.checkPromo,
      state.free_drive,
      state.dateTimeOrder,
    ];
  });

  if (!openConfirmForm && submitting) setSubmitting(false);

  async function confirmCash() {
    if (submitting || typePay?.id !== 'cash' || !thisCity) return;
    if (order?.point_id == null || order.order_id == null) {
      setActiveModalAlert(
        true,
        'Не удалось получить данные заказа. Проверьте историю заказов.',
        false
      );
      return;
    }
    setSubmitting(true);
    showLoad(true);
    try {
      const confirmed = await trueOrderCash(
        token,
        order.point_id,
        order.order_id
      );
      if (!currentSession()) return;
      if (confirmed) {
        finishOrder(thisCity, typePay.id);
        return;
      }
    } catch {
      if (!currentSession()) return;
      setActiveModalAlert(
        true,
        'Не удалось подтвердить заказ. Проверьте историю заказов.',
        false
      );
    }
    setSubmitting(false);
    showLoad(false);
  }

  function finishOrder(city: string, paymentId: string) {
    try {
      const ym_data = {
        city: thisCityRu,
        type_pay: typePay?.name,
        typeOrder: typeOrder == 'pic' ? 'Самовывоз' : 'Доставка',
      };

      const items = (checkNewOrder?.items ?? []).map((item, index) => ({
        id: item?.id ?? 0,
        name: item?.name ?? '',
        price: item?.price ?? 0,
        category: item?.cat_name ?? '',
        quantity: item?.count ?? 0,
        position: index,
      }));

      const payload = buildPurchasePayload({
        order: checkNewOrder?.order,
        items,
        goalParams: ym_data,
      });
      void withOrderEventLock(
        checkNewOrder?.order?.point_id,
        checkNewOrder?.order?.order_id,
        () => {
          if (!currentSession() || !trackPurchase(payload)) return false;
          reachGoal('pay_order', ym_data, city);
          reachGoal(`pay_order_${typeOrder}_${paymentId}`, ym_data, city);
          return true;
        }
      ).catch(() => {});
    } catch (e) {
      console.log(e);
    }

    setTimeout(() => {
      if (!currentSession()) return;
      if (useCartStore.getState().checkNewOrder !== checkNewOrder) return;
      clearCartData(checkoutCart ?? null);
      setConfirmForm(false);
      setPayForm(false);
      push(`/${city}/zakazy`);
    }, 1800);

    setTimeout(() => {
      if (!currentSession()) return;
      getOrderList('zakazy', city, token, { force: true });
      showLoad(false);
    }, 2000);
  }

  const [
    cardPaymentState,
    retryCardPayment,
    cardHostedFallback,
    payCardOnHostedPage,
  ] = useCartStore((state) => [
    state.cardPaymentState,
    state.retryCardPayment,
    state.cardHostedFallback,
    state.payCardOnHostedPage,
  ]);
  const payment =
    typePay?.id === 'online' ? (
      <CardPayment
        state={cardPaymentState}
        confirmation={
          paidConfirmationState !== 'idle' ? <PaidOrderStatus /> : null
        }
        onRetry={retryCardPayment ? () => retryCardPayment() : undefined}
        onHosted={cardHostedFallback ? () => payCardOnHostedPage() : undefined}
      />
    ) : typePay?.id === 'sbp' ? (
      <SbpPayment
        state={sbpPaymentState}
        onPay={sbpPaymentUrl ? () => startSbpRedirect() : undefined}
      />
    ) : null;

  useEffect(() => {
    if (!openConfirmForm) return;

    const TIMEOUT_MS = 1000 * 60 * 10;

    // У заказа «в ближайшее время» сохраняем дату открытия, даже если
    // вкладка вернулась из фонового режима уже после полуночи.
    const orderDate =
      dateTimeOrder?.date &&
      Number(dateTimeOrder.id) !== -1 &&
      dateTimeOrder.name !== 'В ближайшее время'
        ? dateTimeOrder.date
        : orderCityTime().date;

    let closed = false;

    const close = (reason: string) => {
      if (closed) return;
      closed = true;

      if (reason === 'cutoff') {
        setActiveModalAlert(
          true,
          'Сегодня заказы больше не принимаются!',
          false
        );
      }

      setConfirmForm(false);
    };

    if (isOrderCutoffReached(orderDate)) {
      close('cutoff');
      return;
    }

    const startedAt = Date.now();

    const interval = setInterval(() => {
      if (!openConfirmForm) return;

      if (isOrderCutoffReached(orderDate)) {
        close('cutoff');
        clearInterval(interval);
        return;
      }

      if (Date.now() - startedAt >= TIMEOUT_MS) {
        close('timeout');
        clearInterval(interval);
      }
    }, 1000);

    const onVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        isOrderCutoffReached(orderDate)
      ) {
        close('cutoff');
        clearInterval(interval);
      }
    };

    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [openConfirmForm, dateTimeOrder, setConfirmForm, setActiveModalAlert]);

  const { delivery } = checkoutAmounts({
    itemsOffDops,
    dopListCart,
    allPrice,
    checkPromo,
    free_drive,
    typeOrder,
    typePay,
    orderAddr,
  });

  if (
    cardPreflightState === 'checking_order' ||
    cardPreflightState === 'uncertain' ||
    (typePay?.id === 'online' && cardPreflightState !== 'idle')
  ) {
    return (
      <CardPaymentPreflight
        open={openConfirmForm}
        onClose={closeConfirmation}
      />
    );
  }

  const order = checkNewOrder?.order;
  const pickup =
    order?.type_order_ == null
      ? typeOrder === 'pic'
      : Number(order.type_order_) !== 1;
  const destination = pickup
    ? [thisCityRu, order?.point_name]
    : [thisCityRu, order?.street, order?.home, order?.kv && 'кв ' + order.kv];
  const edit = () => {
    closeConfirmation();
    if (!isMobileConfirm && !isCartPage) setActiveModalBasket(true);
  };
  return (
    <ReviewDialog
      open={openConfirmForm}
      mobile={isMobileConfirm}
      title={confirmOrderTitle}
      className={roboto.variable}
      online={Boolean(payment)}
      sbp={typePay?.id === 'sbp'}
      onClose={closeConfirmation}
      onOpen={() => setConfirmForm(true)}
    >
      <OrderReview
        mobile={isMobileConfirm}
        pickup={pickup}
        title={confirmOrderTitle}
        destination={destination.filter(Boolean).join(', ')}
        time={order?.max_time_order ?? ''}
        planned={Number(order?.is_pred) === 1}
        map={
          checkNewOrder && (
            <CartConfirmMap
              open={openConfirmForm}
              checkNewOrder={checkNewOrder}
            />
          )
        }
        lines={(checkNewOrder?.items ?? []).map((item) => ({
          name: item.name ?? '',
          quantity: Number(item.count ?? 0),
          subtotal: Number(item.price ?? 0),
        }))}
        count={itemsCount}
        total={Number(order?.sum_order)}
        delivery={Number(order?.sum_div ?? delivery)}
        promo={order?.promo_name}
        cash={Number(order?.sdacha)}
        payment={typePay?.name}
        comment={order?.comment}
        paymentWidget={payment}
        disabled={submitting}
        onConfirm={typePay?.id === 'cash' ? confirmCash : undefined}
        onBack={typePay?.id === 'cash' ? edit : undefined}
      />
    </ReviewDialog>
  );
}
