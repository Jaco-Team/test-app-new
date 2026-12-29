import { useEffect } from 'react';
import { useRouter } from 'next/router';

import {
  useCartStore,
  useHeaderStoreNew,
  useCitiesStore,
  useProfileStore,
} from '@/components/store.js';

import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Backdrop from '@mui/material/Backdrop';
import useMediaQuery from '@mui/material/useMediaQuery';

import {
  IconClose,
  ArrowLeftMobile,
  Cloud,
  TimeConfirm,
  CheckAuthMobile,
} from '@/ui/Icons';
import { roboto } from '@/ui/Font.js';

import SwipeableDrawer from '@mui/material/SwipeableDrawer';

import CartConfirmMap from '@/modules/cart/cartConfirmMap';
import PaidOrderStatus from './paidOrderStatus';
import CardPaymentPreflight from './cardPaymentPreflight';

import {
  buildPurchasePayload,
  reachGoal,
  trackPurchase,
} from '@/utils/metrika';
import { BREAKPOINTS } from '@/utils/breakpoints';

const confirmOrderTitle = 'Проверьте заказ';
const confirmOrderLabel = 'Подтвердить заказ';

export default function ConfirmForm() {
  const { push } = useRouter();
  const paidConfirmationState = useCartStore(
    (state) => state.paidConfirmationState
  );
  const cardPreflightState = useCartStore((state) => state.cardPreflightState);
  const closeConfirmation = () => {
    const store = useCartStore.getState();
    store.setConfirmForm(false);
    const pending = store.pendingPaidOrder;
    const current = store.checkNewOrder?.order;
    if (
      ['online', 'sbp'].includes(store.typePay?.id) &&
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

  const [getOrderList] = useProfileStore((state) => [state.getOrderList]);

  const [token, showLoad, setActiveModalAlert] = useHeaderStoreNew((state) => [
    state?.token,
    state?.showLoad,
    state.setActiveModalAlert,
  ]);

  const [thisCity, thisCityRu] = useCitiesStore((state) => [
    state.thisCity,
    state.thisCityRu,
  ]);

  const [openPayForm, sbpPaymentState, sbpPaymentUrl, startSbpRedirect] =
    useCartStore((state) => [
      state.openPayForm,
      state.sbpPaymentState,
      state.sbpPaymentUrl,
      state.startSbpRedirect,
    ]);

  const [
    trueOrderCash,
    openConfirmForm,
    setConfirmForm,
    itemsCount,
    typePay,
    //createOrder,
    typeOrder,
    clearCartData,
    setPayForm,
    //setActiveModalBasket,
    checkNewOrder,
    orderAddr,
    itemsOffDops,
    dopListCart,
    allPrice,
    free_drive,
    dateTimeOrder,
  ] = useCartStore((state) => {
    return [
      state.trueOrderCash,
      state.openConfirmForm,
      state.setConfirmForm,
      state.itemsCount,
      state.typePay,
      //state.createOrder,
      state.typeOrder,
      state.clearCartData,
      state.setPayForm,
      //state.setActiveModalBasket,
      state.checkNewOrder,
      state.orderAddr,
      state.itemsOffDops,
      state.dopListCart,
      state.allPrice,
      state.free_drive,
      state.dateTimeOrder,
    ];
  });

  function getWord(int, array) {
    return (
      (array = array || ['позиция', 'позиции', 'позиций']) &&
      array[
        int % 100 > 4 && int % 100 < 20
          ? 2
          : [2, 0, 1, 1, 1, 2][int % 10 < 5 ? int % 10 : 5]
      ]
    );
  }

  async function create_order() {
    const paymentMethod = String(typePay?.id || '').toLowerCase();
    if (paymentMethod === 'online' || paymentMethod === 'sbp') {
      return;
    }

    showLoad(true);

    //const res = await createOrder(token, thisCity, trueOrderCLose);
    const res = await trueOrderCash(
      token,
      checkNewOrder?.order?.point_id,
      checkNewOrder?.order?.order_id
    );

    showLoad(false);

    if (res == true) {
      trueOrderCLose();
    }
  }

  function trueOrderCLose() {
    showLoad(true);

    //setTimeout(() => {
    try {
      const ym_data = {
        city: thisCityRu,
        type_pay: typePay?.name,
        typeOrder: typeOrder == 'pic' ? 'Самовывоз' : 'Доставка',
      };

      // 1) цели: основной + городской
      reachGoal('pay_order', ym_data);
      reachGoal(`pay_order_${typeOrder}_${typePay.id}`, ym_data);
      const items = (checkNewOrder?.items ?? []).map((item, index) => ({
        id: item?.id ?? 0,
        name: item?.name ?? '',
        price: item?.price ?? 0,
        category: item?.cat_name ?? '',
        quantity: item?.count ?? 0,
        position: index,
      }));

      trackPurchase(
        buildPurchasePayload({
          order: checkNewOrder?.order,
          items,
          goalParams: ym_data,
        })
      );

      try {
        window.tgp?.('event', 'HbWMUPHc-UVXQB2SU');
        if (thisCityRu == 'Самара') {
          // roistat.event.send('pay_order_samara');
          // roistat.event.send('pay_order_samara_'+typeOrder+'_'+typePay?.id);
        }

        if (thisCityRu == 'Тольятти') {
          // roistat.event.send('pay_order_togliatti');
          // roistat.event.send('pay_order_togliatti_'+typeOrder+'_'+typePay?.id);
        }

        // roistat.event.send('pay_order');
        // roistat.event.send('pay_order_'+typeOrder+'_'+typePay?.id);
      } catch (e) {
        console.log(e);
      }
    } catch (e) {
      console.log(e);
    }

    setTimeout(() => {
      clearCartData();
      setConfirmForm(false);
      setPayForm(false);
      push(`/${thisCity}/zakazy`);
    }, 1800);

    setTimeout(() => {
      getOrderList('zakazy', thisCity, token, { force: true });
      showLoad(false);
    }, 2000);
    //}, 300);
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
  const cardPaymentStatus =
    typePay?.id === 'online' ? (
      <div role="status" aria-live="polite">
        {paidConfirmationState !== 'idle' ? <PaidOrderStatus /> : null}
        {cardPaymentState === 'loading' ? 'Загружаем форму оплаты…' : null}
        {cardPaymentState === 'error' && paidConfirmationState === 'idle' ? (
          <div className="cardPaymentFallback">
            <p>
              Не удалось открыть форму оплаты.
              {cardHostedFallback
                ? ' Можно оплатить заказ на защищённой странице ЮKassa.'
                : ''}
            </p>
            {cardHostedFallback ? (
              <button
                type="button"
                className="confirmBTN"
                onClick={() => {
                  void payCardOnHostedPage();
                }}
              >
                Оплатить на сайте ЮKassa
              </button>
            ) : null}
            <button
              type="button"
              className={
                cardHostedFallback
                  ? 'confirmBTN cardPaymentFallback__secondary'
                  : 'confirmBTN'
              }
              onClick={() => retryCardPayment?.()}
            >
              Повторить загрузку формы оплаты
            </button>
          </div>
        ) : null}
      </div>
    ) : null;

  const sbpStatus =
    typePay?.id === 'sbp' ? (
      <div className="sbpPaymentAction" role="status" aria-live="polite">
        {sbpPaymentState === 'processing'
          ? 'Банк подтвердил платёж. Ожидаем подтверждения заказа.'
          : sbpPaymentState === 'canceled' || sbpPaymentState === 'error'
            ? 'Не удалось открыть оплату СБП. Для новой попытки оформите заказ заново.'
            : 'Проверьте заказ и перейдите к оплате через СБП.'}
        {sbpPaymentState === 'ready' && sbpPaymentUrl && (
          <button
            type="button"
            className="confirmBTN"
            onClick={() => startSbpRedirect()}
          >
            Оплатить СБП
          </button>
        )}
      </div>
    ) : null;

  // const openFormOrder = () => {
  //   setConfirmForm(false);
  //   setActiveModalBasket(true);
  // };

  //<ArrowLeftMobile onClick={openFormOrder} />

  // useEffect(() => {
  //   if(openConfirmForm === true) {
  //     let timerFunc = setTimeout(() => {
  //       setConfirmForm(false)
  //     }, 1000 * 60 * 12); //12 минут
  //     return () => clearTimeout(timerFunc);
  //   }
  // }, [openConfirmForm]);

  useEffect(() => {
    if (!openConfirmForm) return;

    const TIMEOUT_MS = 1000 * 60 * 10;

    const getNow = () => new Date(Date.now());

    const formatYMD = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    const isTodayOrder = () => {
      const dto = dateTimeOrder;

      // "В ближайшее время" / дата не выбрана = считаем заказом на сегодня
      if (!dto?.date || dto?.name === 'В ближайшее время' || dto?.id === -1) {
        return true;
      }

      return dto.date === formatYMD(getNow());
    };

    const shouldCheckCutoff = isTodayOrder();

    const now = getNow();
    const cutoff = new Date(now);
    cutoff.setHours(21, 35, 0, 0);

    const isAfterCutoff = () => Date.now() >= cutoff.getTime();

    let closed = false;

    const close = (reason) => {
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

    // cutoff проверяем только для заказа НА СЕГОДНЯ
    if (shouldCheckCutoff && isAfterCutoff()) {
      close('cutoff');
      return;
    }

    const startedAt = Date.now();

    const interval = setInterval(() => {
      if (!openConfirmForm) return;

      if (shouldCheckCutoff && isAfterCutoff()) {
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
        shouldCheckCutoff &&
        isAfterCutoff()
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

  //<span className="confirmText">Чтобы всё прошло по плану, проверьте, пожалуйста, условия получения и состав вашего заказа:</span>

  let price1 = itemsOffDops.reduce(
    (all, it) => parseInt(all) + parseInt(it.count) * parseInt(it.one_price),
    0
  );
  let price2 = dopListCart.reduce(
    (all, it) => parseInt(all) + parseInt(it.count) * parseInt(it.one_price),
    0
  );

  let allPriceWithoutPromo_new = price1 + price2;

  let NewSummDiv = typeOrder == 'pic' ? 0 : (orderAddr?.sum_div ?? 0);

  if (parseInt(free_drive) == 1) {
    if (parseInt(allPriceWithoutPromo_new) > 0 || parseInt(allPrice) > 0) {
      NewSummDiv = 0;
    } else {
      NewSummDiv = 1;
    }
  }

  if (typePay?.id === 'online' && cardPreflightState !== 'idle') {
    return (
      <CardPaymentPreflight
        open={openConfirmForm}
        onClose={closeConfirmation}
      />
    );
  }

  return (
    <>
      {isMobileConfirm ? (
        <SwipeableDrawer
          anchor={'bottom'}
          open={openConfirmForm}
          onClose={closeConfirmation}
          onOpen={() => setConfirmForm(true)}
          className={
            (typePay?.id === 'cash'
              ? 'cartConfirmFormMobile_cash '
              : 'cartConfirmFormMobile ') +
            (typePay?.id === 'sbp' ? 'cartConfirmFormMobile_sbp ' : '') +
            roboto.variable
          }
          disableSwipeToOpen
        >
          {typePay?.id === 'cash' ? (
            <div className="container">
              <div className="confirmHeaderBlock">
                {/* { openPayForm === false ? false :
                } */}

                <div className="line" />
                <span className="confirmHeader">{confirmOrderTitle}</span>

                {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
                  <div className="confirmAddr">
                    <span>Доставим по адресу:</span>
                    <span>
                      {thisCityRu +
                        ', ' +
                        checkNewOrder?.order?.street +
                        ', ' +
                        checkNewOrder?.order?.home +
                        ', кв ' +
                        checkNewOrder?.order?.kv}
                    </span>
                  </div>
                ) : (
                  <div className="confirmAddr">
                    <span>Приготовим по адресу:</span>
                    <span>
                      {thisCityRu + ', ' + checkNewOrder?.order?.point_name}
                    </span>
                  </div>
                )}

                <span className="confirmTime">
                  {checkNewOrder?.order?.max_time_order}
                </span>

                <span className="confirmText_2"></span>

                {parseInt(checkNewOrder?.order?.type_order_) == 1 &&
                parseInt(checkNewOrder?.order?.is_pred) == 1 ? (
                  <div className="confirmMessage">
                    <TimeConfirm style={{ fill: '#fff' }} />

                    <span>
                      Пожалуйста, будьте по адресу в указанный промежуток
                      времени.
                    </span>
                  </div>
                ) : (
                  false
                )}

                {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
                  <div className="confirmMessage">
                    <Cloud />
                    <span>
                      Из-за погодных условий сегодня курьер может ехать дольше,
                      чем обычно
                    </span>
                  </div>
                ) : (
                  false
                )}

                <CartConfirmMap
                  open={openConfirmForm}
                  checkNewOrder={checkNewOrder}
                />

                <div className="cofirmDivider" />
              </div>

              <div className="confirmScroll">
                <div className={'cofirmTable'}>
                  {checkNewOrder?.items?.map((item, key) => (
                    <div key={key}>
                      <span>{item.name}</span>
                      <span>{item.count}</span>
                      <span>
                        {new Intl.NumberFormat('ru-RU').format(item.price)} ₽
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="confirmFooter">
                <div className="cofirmDivider" />

                {typeOrder == 'pic' ? null : (
                  <div className="confirmDelivery">
                    <span>Доставка:</span>
                    <span>
                      {new Intl.NumberFormat('ru-RU').format(NewSummDiv)} ₽
                    </span>
                  </div>
                )}

                <div className="confirmTotal">
                  <span>
                    Итого: {itemsCount} {getWord(itemsCount)}
                  </span>
                  <span>
                    {new Intl.NumberFormat('ru-RU').format(
                      checkNewOrder?.order?.sum_order
                    )}{' '}
                    ₽
                  </span>
                </div>

                {checkNewOrder?.order?.promo_name?.length > 0 ? (
                  <div className="confirmPromo promo">
                    <CheckAuthMobile />
                    <span>{`Применили промокод ${checkNewOrder?.order?.promo_name}`}</span>
                  </div>
                ) : null}

                {parseInt(checkNewOrder?.order?.sdacha) > 0 ? (
                  <div className={'confirmPromo promo'}>
                    <CheckAuthMobile />
                    <span>{`Привезём сдачу с ${checkNewOrder?.order?.sdacha} ₽`}</span>
                  </div>
                ) : null}

                {/* <div className="ContainerCart" style={{width: '100%'}}>
                  <div className="Line"></div>
                  <div id="payment-form-confirm" />
                </div> */}

                {/* { typePay?.id == 'online' || typePay?.id == 'sbp' ? false : */}
                <button className="confirmBTN" onClick={() => create_order()}>
                  {confirmOrderLabel}
                </button>
                {/* } */}
              </div>
            </div>
          ) : (
            <div className="container">
              <div className="line" />
              <span className="confirmHeader">{confirmOrderTitle}</span>

              {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
                <div className="confirmAddr">
                  <span>Доставим по адресу:</span>
                  <span>
                    {thisCityRu +
                      ', ' +
                      checkNewOrder?.order?.street +
                      ', ' +
                      checkNewOrder?.order?.home +
                      ', кв ' +
                      checkNewOrder?.order?.kv}
                  </span>
                </div>
              ) : (
                <div className="confirmAddr">
                  <span>Приготовим по адресу:</span>
                  <span>
                    {thisCityRu + ', ' + checkNewOrder?.order?.point_name}
                  </span>
                </div>
              )}

              <span className="confirmTime">
                {checkNewOrder?.order?.max_time_order}
              </span>

              <span className="confirmText_2"></span>

              {parseInt(checkNewOrder?.order?.type_order_) == 1 &&
              parseInt(checkNewOrder?.order?.is_pred) == 1 ? (
                <div className="confirmMessage">
                  <TimeConfirm style={{ fill: '#fff' }} />

                  <span>
                    Пожалуйста, будьте по адресу в указанный промежуток времени.
                  </span>
                </div>
              ) : (
                false
              )}

              {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
                <div className="confirmMessage">
                  <Cloud />
                  <span>
                    Из-за погодных условий сегодня курьер может ехать дольше,
                    чем обычно
                  </span>
                </div>
              ) : (
                false
              )}

              <CartConfirmMap
                open={openConfirmForm}
                checkNewOrder={checkNewOrder}
              />

              <div className="cofirmDivider" />

              <div className={'cofirmTable'}>
                {checkNewOrder?.items?.map((item, key) => (
                  <div key={key}>
                    <span>{item.name}</span>
                    <span>{item.count}</span>
                    <span>
                      {new Intl.NumberFormat('ru-RU').format(item.price)} ₽
                    </span>
                  </div>
                ))}
              </div>

              <div className="cofirmDivider" />

              {typeOrder == 'pic' ? null : (
                <div className="confirmDelivery">
                  <span>Доставка:</span>
                  <span>
                    {new Intl.NumberFormat('ru-RU').format(NewSummDiv)} ₽
                  </span>
                </div>
              )}

              <div className="confirmTotal">
                <span>
                  Итого: {itemsCount} {getWord(itemsCount)}
                </span>
                <span>
                  {new Intl.NumberFormat('ru-RU').format(
                    checkNewOrder?.order?.sum_order
                  )}{' '}
                  ₽
                </span>
              </div>

              {checkNewOrder?.order?.promo_name?.length > 0 ? (
                <div className="confirmPromo promo">
                  <CheckAuthMobile />
                  <span>{`Применили промокод ${checkNewOrder?.order?.promo_name}`}</span>
                </div>
              ) : null}

              {parseInt(checkNewOrder?.order?.sdacha) > 0 ? (
                <div className={'confirmPromo promo'}>
                  <CheckAuthMobile />
                  <span>{`Привезём сдачу с ${checkNewOrder?.order?.sdacha} ₽`}</span>
                </div>
              ) : null}

              {typePay?.id === 'online' && (
                <div className="ContainerCart" style={{ width: '100%' }}>
                  <div className="Line"></div>
                  <div id="payment-form-confirm" />
                </div>
              )}

              {cardPaymentStatus}
              {sbpStatus}

              {/* { typePay?.id == 'online' || typePay?.id == 'sbp' ? false :
                <button className="confirmBTN" onClick={ () => create_order() }>{confirmOrderLabel}</button>
              } */}
            </div>
          )}
        </SwipeableDrawer>
      ) : typePay?.id === 'cash' ? (
        <Dialog
          onClose={closeConfirmation}
          className={'cartConfirmFormPC_cash ' + roboto.variable}
          open={openConfirmForm}
          slots={Backdrop}
          slotProps={{ timeout: 500 }}
        >
          <DialogContent>
            <IconButton className="closeButton" onClick={closeConfirmation}>
              <IconClose />
            </IconButton>

            {/* 
              { openPayForm === false ? false :
              } */}

            <div className="confirmHeaderBlock">
              <div className="confirmHeader">
                <span>{confirmOrderTitle}</span>
              </div>

              {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
                <div className="confirmAddr">
                  <span>Доставим по адресу:</span>
                  <span>
                    {thisCityRu +
                      ', ' +
                      checkNewOrder?.order?.street +
                      ', ' +
                      checkNewOrder?.order?.home +
                      ', кв ' +
                      checkNewOrder?.order?.kv}
                  </span>
                </div>
              ) : (
                <div className="confirmAddr">
                  <span>Приготовим по адресу:</span>
                  <span>
                    {thisCityRu + ', ' + checkNewOrder?.order?.point_name}
                  </span>
                </div>
              )}

              <span className="confirmTime">
                {checkNewOrder?.order?.max_time_order}
              </span>

              <span className="confirmText_2"></span>

              {parseInt(checkNewOrder?.order?.type_order_) == 1 &&
              parseInt(checkNewOrder?.order?.is_pred) == 1 ? (
                <div className="confirmMessage">
                  <TimeConfirm style={{ fill: '#fff' }} />

                  <span>
                    Пожалуйста, будьте по адресу в указанный промежуток времени.
                  </span>
                </div>
              ) : (
                false
              )}

              {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
                <div className="confirmMessage">
                  <Cloud />
                  <span>
                    Из-за погодных условий сегодня курьер может ехать дольше,
                    чем обычно
                  </span>
                </div>
              ) : (
                false
              )}

              <CartConfirmMap
                open={openConfirmForm}
                checkNewOrder={checkNewOrder}
              />

              <div className="cofirmDivider" />
            </div>

            <div className="confirmScroll">
              <div className={'cofirmTable'}>
                {checkNewOrder?.items?.map((item, key) => (
                  <div key={key}>
                    <span>{item.name}</span>
                    <span>{item.count}</span>
                    <span>
                      {new Intl.NumberFormat('ru-RU').format(item.price)} ₽
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="confirmFooter">
              <div className="cofirmDivider" />

              {typeOrder == 'pic' ? null : (
                <div className="confirmDelivery">
                  <span>Доставка:</span>
                  <span>
                    {new Intl.NumberFormat('ru-RU').format(NewSummDiv)} ₽
                  </span>
                </div>
              )}

              <div className="confirmTotal">
                <span>
                  Итого: {itemsCount} {getWord(itemsCount)}
                </span>
                <span>
                  {new Intl.NumberFormat('ru-RU').format(
                    checkNewOrder?.order?.sum_order
                  )}{' '}
                  ₽
                </span>
              </div>

              {checkNewOrder?.order?.promo_name?.length > 0 ? (
                <div className="confirmPromo promo">
                  <CheckAuthMobile />
                  <span>{`Применили промокод ${checkNewOrder?.order?.promo_name}`}</span>
                </div>
              ) : null}

              {parseInt(checkNewOrder?.order?.sdacha) > 0 ? (
                <div className={'confirmPromo promo'}>
                  <CheckAuthMobile />
                  <span>{`Привезём сдачу с ${checkNewOrder?.order?.sdacha} ₽`}</span>
                </div>
              ) : null}

              {/* <div className="ContainerCart" style={{width: '100%'}}>
                  <div className="Line"></div>
                  <div id="payment-form-confirm" />
                </div> */}

              {/* { typePay?.id == 'online' || typePay?.id == 'sbp' ? false : */}
              <button className="confirmBTN" onClick={() => create_order()}>
                {confirmOrderLabel}
              </button>
              {/* } */}
            </div>
          </DialogContent>
        </Dialog>
      ) : (
        <Dialog
          onClose={closeConfirmation}
          className={'cartConfirmFormPC ' + roboto.variable}
          open={openConfirmForm}
          slots={Backdrop}
          slotProps={{ timeout: 500 }}
          scroll="body"
        >
          <DialogContent>
            <IconButton className="closeButton" onClick={closeConfirmation}>
              <IconClose />
            </IconButton>

            <div className="confirmHeader">
              <span>{confirmOrderTitle}</span>
            </div>

            {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
              <div className="confirmAddr">
                <span>Доставим по адресу:</span>
                <span>
                  {thisCityRu +
                    ', ' +
                    checkNewOrder?.order?.street +
                    ', ' +
                    checkNewOrder?.order?.home +
                    ', кв ' +
                    checkNewOrder?.order?.kv}
                </span>
              </div>
            ) : (
              <div className="confirmAddr">
                <span>Приготовим по адресу:</span>
                <span>
                  {thisCityRu + ', ' + checkNewOrder?.order?.point_name}
                </span>
              </div>
            )}

            <span className="confirmTime">
              {checkNewOrder?.order?.max_time_order}
            </span>

            <span className="confirmText_2"></span>

            {parseInt(checkNewOrder?.order?.type_order_) == 1 &&
            parseInt(checkNewOrder?.order?.is_pred) == 1 ? (
              <div className="confirmMessage">
                <TimeConfirm style={{ fill: '#fff' }} />

                <span>
                  Пожалуйста, будьте по адресу в указанный промежуток времени.
                </span>
              </div>
            ) : (
              false
            )}

            {parseInt(checkNewOrder?.order?.type_order_) == 1 ? (
              <div className="confirmMessage">
                <Cloud />
                <span>
                  Из-за погодных условий сегодня курьер может ехать дольше, чем
                  обычно
                </span>
              </div>
            ) : (
              false
            )}

            <CartConfirmMap
              open={openConfirmForm}
              checkNewOrder={checkNewOrder}
            />

            <div className="cofirmDivider" />

            <div className={'cofirmTable'}>
              {checkNewOrder?.items?.map((item, key) => (
                <div key={key}>
                  <span>{item.name}</span>
                  <span>{item.count}</span>
                  <span>
                    {new Intl.NumberFormat('ru-RU').format(item.price)} ₽
                  </span>
                </div>
              ))}
            </div>

            <div className="cofirmDivider" />

            {typeOrder == 'pic' ? null : (
              <div className="confirmDelivery">
                <span>Доставка:</span>
                <span>
                  {new Intl.NumberFormat('ru-RU').format(NewSummDiv)} ₽
                </span>
              </div>
            )}

            <div className="confirmTotal">
              <span>
                Итого: {itemsCount} {getWord(itemsCount)}
              </span>
              <span>
                {new Intl.NumberFormat('ru-RU').format(
                  checkNewOrder?.order?.sum_order
                )}{' '}
                ₽
              </span>
            </div>

            {checkNewOrder?.order?.promo_name?.length > 0 ? (
              <div className="confirmPromo promo">
                <CheckAuthMobile />
                <span>{`Применили промокод ${checkNewOrder?.order?.promo_name}`}</span>
              </div>
            ) : null}

            {parseInt(checkNewOrder?.order?.sdacha) > 0 ? (
              <div className={'confirmPromo promo'}>
                <CheckAuthMobile />
                <span>{`Привезём сдачу с ${checkNewOrder?.order?.sdacha} ₽`}</span>
              </div>
            ) : null}

            {typePay?.id === 'online' && (
              <div className="ContainerCart" style={{ width: '100%' }}>
                <div className="Line"></div>
                <div id="payment-form-confirm" />
              </div>
            )}

            {cardPaymentStatus}
            {sbpStatus}

            {/* { typePay?.id == 'online' || typePay?.id == 'sbp' ? false :
                <button className="confirmBTN" onClick={ () => create_order() }>{confirmOrderLabel}</button>
              } */}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
