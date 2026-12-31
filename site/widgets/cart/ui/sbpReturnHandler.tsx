import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { PaymentReturnNoticeView } from '@stories/features/checkout/ui/payment/PaymentReturnNoticeView';
import { api, trackPaymentClientEvent } from '@/site/shared/api/client';
import {
  useCartStore,
  useHeaderStoreNew,
  useCitiesStore,
  useProfileStore,
} from '@/site/entities/session';
import {
  readSbpReturn,
  samePaidOrder,
  sbpOrdersPath,
} from '@/site/shared/lib/sbpReturn';
import PaidOrderStatus from './paidOrderStatus';

type OrderReference = NonNullable<
  ReturnType<typeof readSbpReturn>['reference']
>;
interface PaymentNotice {
  reference?: OrderReference;
  text?: string;
  busy?: boolean;
  status?: 'confirmed' | 'canceled' | 'history';
}

// Один обработчик для карты и СБП на всех размерах экрана.
export default function SbpReturnHandler({ city }: { city: string }) {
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
  const [notice, setNotice] = useState<PaymentNotice | null>(null);
  const returnInfo = useMemo(
    () => readSbpReturn(router.query, router.asPath),
    [router.query, router.asPath]
  );
  const returned = router.isReady && returnInfo.requested;
  const ordersPath = `/${city}/zakazy`;
  const scope = `${token}:${activeCity}:${router.asPath}`;
  const activeScope = useRef(scope);
  const mounted = useRef(false);
  const isolatedRequest = useRef<{
    scope: string;
    promise: Promise<void>;
  } | null>(null);
  const trackedReturn = useRef('');
  useEffect(() => {
    activeScope.current = scope;
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, [scope]);
  const pathname = router.asPath.split(/[?#]/, 1)[0];
  // Очистка параметров возврата сохраняет результат проверки, смена заказа — нет.
  const context = `${token}:${activeCity}:${city}:${pathname}:${pending?.pointId}:${pending?.orderId}`;
  const returnPath = returned ? router.asPath : null;
  const [previous, setPrevious] = useState({ context, returnPath, state });
  if (
    previous.context !== context ||
    previous.returnPath !== returnPath ||
    previous.state !== state
  ) {
    const newReturn =
      previous.context !== context ||
      (returnPath && previous.returnPath !== returnPath);
    setPrevious({ context, returnPath, state });
    if (newReturn) setNotice(null);
    if (newReturn || previous.state !== state) setDismissed(false);
  }

  const refreshHistory = useCallback(() => {
    const profile = useProfileStore.getState();
    void profile.getOrderList('zakazy', city, token, { force: true });
    void profile.getCountPromos_Orders(city, { force: true });
  }, [city, token]);
  const cleanReturn = useCallback(() => {
    return router.replace(sbpOrdersPath(router.asPath, city, true), undefined, {
      shallow: true,
      scroll: false,
    });
  }, [router, city]);

  // Не прерываем подтверждение другого заказа ради старой ссылки возврата.
  const verifySeparateReference = useCallback(
    (reference: OrderReference) => {
      if (isolatedRequest.current?.scope === scope)
        return isolatedRequest.current.promise;
      const current = () =>
        mounted.current &&
        activeScope.current === scope &&
        useHeaderStoreNew.getState().token === token &&
        useCitiesStore.getState().thisCity === city;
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
            (response.status === 'confirmed' || response.status === 'canceled')
          ) {
            refreshHistory();
            setNotice({
              text:
                response.status === 'confirmed'
                  ? `Заказ №${reference.orderId} подтверждён. Его статус указан в истории.`
                  : `Заказ №${reference.orderId} или его оплата отменены. Проверьте историю заказов.`,
              status: response.status,
            });
            void cleanReturn();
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
    },
    [scope, token, city, refreshHistory, cleanReturn]
  );

  useEffect(() => {
    if (!router.isReady || !city || !token || activeCity !== city) return;
    const store = useCartStore.getState();
    if (returned && pathname !== ordersPath) {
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
      const target = `${token}:${activeCity}:${sbpOrdersPath(router.asPath, city, true)}`;
      void cleanReturn().then((changed) => {
        if (
          changed &&
          mounted.current &&
          (activeScope.current === scope || activeScope.current === target)
        ) {
          setNotice({ status: 'history' });
        }
      });
      return;
    }
    if (order?.city === city && (restored || returned || order.startedAt)) {
      void store.startPaidConfirmation();
    }
  }, [
    city,
    activeCity,
    token,
    router,
    pathname,
    ordersPath,
    returned,
    returnInfo,
    verifySeparateReference,
    refreshHistory,
    cleanReturn,
    scope,
  ]);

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
    if (pathname !== ordersPath || returned) void cleanReturn();
  }, [
    state,
    pending,
    city,
    navigate,
    returned,
    router.isReady,
    pathname,
    ordersPath,
    returnInfo,
    cleanReturn,
  ]);

  useEffect(() => {
    if (
      returned &&
      pending &&
      pending.city === city &&
      state === 'canceled' &&
      (!returnInfo.reference ||
        samePaidOrder(pending, returnInfo.reference, city))
    )
      void cleanReturn();
  }, [state, pending, city, returned, returnInfo, cleanReturn]);

  const loginRequired = returned && !token;
  const separate =
    returned && pending && !samePaidOrder(pending, returnInfo.reference, city)
      ? returnInfo.reference
      : null;
  const activeNotice = separate
    ? (notice ?? {
        text: `Проверяем заказ №${separate.orderId}…`,
        reference: separate,
        busy: true,
      })
    : notice?.reference
      ? null
      : notice;
  const retryReference = activeNotice?.reference;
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
      onRetry={
        retryReference
          ? () => {
              setNotice(null);
              void verifySeparateReference(retryReference);
            }
          : undefined
      }
    >
      {activeNotice ? activeNotice.text : <PaidOrderStatus />}
    </PaymentReturnNoticeView>
  );
}
