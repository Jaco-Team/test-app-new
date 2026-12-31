import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { PaymentReturnNoticeView } from '@stories/features/checkout/ui/payment/PaymentReturnNoticeView';
import { api, trackPaymentClientEvent } from '@/components/api';
import {
  useCartStore,
  useHeaderStoreNew,
  useCitiesStore,
  useProfileStore,
} from '@/components/store';
import { readSbpReturn, samePaidOrder, sbpOrdersPath } from '@/utils/sbpReturn';
import PaidOrderStatus from './paidOrderStatus';

// Один обработчик для карты и СБП на всех размерах экрана.
export default function SbpReturnHandler({ city }) {
  const router = useRouter();
  const activeCity = useCitiesStore((store) => store.thisCity);
  const token = useHeaderStoreNew((state) => state.token);
  const [pending, state, openConfirmForm, navigate] = useCartStore((store) => [
    store.pendingPaidOrder,
    store.paidConfirmationState,
    store.openConfirmForm,
    store.paidConfirmationNavigate,
  ]);
  const [dismissed, setDismissed] = useState(false);
  const [notice, setNotice] = useState(null);
  const returnInfo = readSbpReturn(router.query, router.asPath);
  const returned = router.isReady && returnInfo.requested;
  const ordersPath = `/${city}/zakazy`;
  const scope = `${token}:${activeCity}:${router.asPath}`;
  const activeScope = useRef(scope);
  activeScope.current = scope;
  const mounted = useRef(false);
  const isolatedRequest = useRef(null);
  const trackedReturn = useRef('');
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const pathname = router.asPath.split(/[?#]/, 1)[0];
  useEffect(() => {
    setNotice(null);
    setDismissed(false);
  }, [token, city, activeCity, pathname]);
  const pendingIdentity = `${pending?.pointId}:${pending?.orderId}`;
  const previousPending = useRef(pendingIdentity);
  useEffect(() => {
    if (previousPending.current !== pendingIdentity) setNotice(null);
    previousPending.current = pendingIdentity;
  }, [pendingIdentity]);

  const refreshHistory = () => {
    const profile = useProfileStore.getState();
    void profile.getOrderList('zakazy', city, token, { force: true });
    void profile.getCountPromos_Orders(city, { force: true });
  };
  const cleanReturn = () =>
    void router.replace(sbpOrdersPath(router.asPath, city, true), undefined, {
      shallow: true,
      scroll: false,
    });

  // Не прерываем подтверждение другого заказа ради старой ссылки возврата.
  const verifySeparateReference = (reference) => {
    if (isolatedRequest.current?.scope === scope)
      return isolatedRequest.current.promise;
    const current = () =>
      mounted.current &&
      activeScope.current === scope &&
      useHeaderStoreNew.getState().token === token &&
      useCitiesStore.getState().thisCity === city;
    setNotice({
      text: `Проверяем заказ №${reference.orderId}…`,
      reference,
      busy: true,
    });
    const promise = Promise.resolve()
      .then(async () => {
        let response;
        try {
          response = await api('cart', {
            type: 'confirm_paid_order',
            token,
            point_id: reference.pointId,
            order_id: reference.orderId,
            __retryAttempts: 1,
          });
        } catch {
          response = null;
        }
        if (!current()) return;
        if (
          response?.st === true &&
          ['confirmed', 'canceled'].includes(response.status)
        ) {
          refreshHistory();
          setNotice({
            text:
              response.status === 'confirmed'
                ? `Заказ №${reference.orderId} подтверждён. Его статус указан в истории.`
                : `Заказ №${reference.orderId} или его оплата отменены. Проверьте историю заказов.`,
            status: response.status,
          });
          cleanReturn();
        } else {
          setNotice({
            reference,
            text: 'Пока не удалось подтвердить заказ. Проверьте ещё раз — повторно оплачивать его не нужно.',
          });
        }
      })
      .finally(() => {
        if (isolatedRequest.current?.promise === promise)
          isolatedRequest.current = null;
      });
    isolatedRequest.current = { scope, promise };
    return promise;
  };

  useEffect(() => {
    if (!router.isReady || !city || !token || activeCity !== city) return;
    const store = useCartStore.getState();
    if (returned && router.asPath.split(/[?#]/, 1)[0] !== ordersPath) {
      void router.replace(sbpOrdersPath(router.asPath, city));
      return;
    }
    // Статистика: клиент вернулся на сайт со страницы оплаты (СБП или карта на странице ЮKassa).
    if (
      returned &&
      returnInfo.reference &&
      trackedReturn.current !== router.asPath
    ) {
      trackedReturn.current = router.asPath;
      trackPaymentClientEvent('payment_return_opened', {
        payment_action: 'widget',
        payment_method: returnInfo.method || 'sbp',
        payment_confirmation: 'redirect',
        point_id: returnInfo.reference.pointId,
        order_id: returnInfo.reference.orderId,
        outcome: 'success',
      });
    }
    // Ожидание старого платежа не вмешивается в корзину и новое оформление.
    if (!returned && pathname !== ordersPath) return;
    const restored = !store.pendingPaidOrder;
    let order = store.restorePaidOrder(city);
    if (returned && returnInfo.reference) {
      if (order && !samePaidOrder(order, returnInfo.reference, city)) {
        void verifySeparateReference(returnInfo.reference);
        return;
      }
      if (!order)
        order = store.registerPaidOrder(
          {
            ...returnInfo.reference,
            city,
            method: returnInfo.method || 'sbp',
            trackPurchase: false,
          },
          token
        );
    } else if (returned && returnInfo.legacy && !order) {
      const legacy = store.restorePendingSbpOrder(city);
      if (legacy?.city === city)
        order = store.registerPaidOrder(
          { ...legacy, method: 'sbp', trackPurchase: false },
          token
        );
    }
    if (
      returned &&
      (returnInfo.invalid ||
        !order ||
        order.city !== city ||
        (returnInfo.legacy && order.method !== 'sbp'))
    ) {
      refreshHistory();
      setNotice({ status: 'history' });
      cleanReturn();
      return;
    }
    if (returned) setNotice(null);
    if (order?.city === city && (restored || returned || order.startedAt)) {
      void store.startPaidConfirmation();
    }
  }, [city, activeCity, token, returned, router.isReady, router.asPath]);

  useEffect(() => {
    setDismissed(false);
  }, [pending?.orderId, pending?.pointId, state]);

  useEffect(() => {
    if (
      !router.isReady ||
      !pending ||
      pending.city !== city ||
      state !== 'confirmed' ||
      (!navigate && !returned)
    )
      return;
    if (
      returned &&
      (returnInfo.invalid ||
        (returnInfo.reference &&
          !samePaidOrder(pending, returnInfo.reference, city)))
    )
      return;
    useCartStore.setState({ paidConfirmationNavigate: false });
    if (router.asPath.split(/[?#]/, 1)[0] !== ordersPath || returned)
      cleanReturn();
  }, [state, pending, city, navigate, returned, router.isReady, router.asPath]);

  useEffect(() => {
    if (
      returned &&
      pending &&
      pending.city === city &&
      state === 'canceled' &&
      (!returnInfo.reference ||
        samePaidOrder(pending, returnInfo.reference, city))
    )
      cleanReturn();
  }, [state, pending, city, returned, router.isReady, router.asPath]);

  const loginRequired = returned && !token;
  const activeNotice =
    notice?.reference &&
    (!returned ||
      !samePaidOrder({ ...notice.reference, city }, returnInfo.reference, city))
      ? null
      : notice;
  // Общая плашка о старом неоплаченном заказе больше не показывается.
  if (!returned && !activeNotice) return null;
  if (
    dismissed ||
    openConfirmForm ||
    (!activeNotice &&
      !loginRequired &&
      (!pending || pending.city !== city || state === 'idle'))
  )
    return null;
  return (
    <PaymentReturnNoticeView
      signedIn={!loginRequired}
      confirmed={(activeNotice ? activeNotice.status : state) === 'confirmed'}
      onClose={() => setDismissed(true)}
      busy={activeNotice?.busy}
      onRetry={activeNotice?.reference ? () => verifySeparateReference(activeNotice.reference) : undefined}
    >
      {activeNotice ? activeNotice.text : <PaidOrderStatus />}
    </PaymentReturnNoticeView>
  );
}
