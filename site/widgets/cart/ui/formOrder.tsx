import { checkoutAmounts } from '@/storefront/entities/cart';
import { CheckoutFormFields } from '@/storefront/features/checkout/ui/home-fields/CheckoutFormFields';
import {
  CheckoutLayout,
  CheckoutTotals,
} from '@/storefront/widgets/cart/ui/basket/BasketView';
import CartItems from '@/site/widgets/cart/ui/CartItems';
import CartCatalogRetry from './CartCatalogRetry';
import { PromoField } from '@/storefront/widgets/cart/ui/basket/PromoField';
import {
  checkoutFields,
  checkoutOption,
  isPickupPoint,
  type CheckoutChoice,
} from '@/site/widgets/cart/model/checkoutOptions';
import { CheckoutMenu } from '@/storefront/features/checkout/ui/home-fields/CheckoutMenu';
import { useState, useEffect, useEffectEvent, useRef } from 'react';
import { preloadYooMoneyCheckoutWidget } from '@/site/shared/lib/checkoutWidgetLoader';

import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { useRouter } from 'next/router';
import useMediaQuery from '@mui/material/useMediaQuery';

import { roboto } from '@/storefront/shared/ui/Font';

import { orderCityTime } from '@/site/shared/lib/orderCityTime';
import { isValidEmail } from '@/storefront/shared/lib/email';

import { useCheckedOrder } from './useCheckedOrder';
import { usePromoInput } from '../model/usePromoInput';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import { hasDeliveryCoordinates } from '@/site/shared/lib/streetAddress';

import { switchCity } from '@/site/features/city/model/switchCity';
import {
  cartPaymentOptions,
  scheduleError,
} from '@/site/shared/lib/cartPaymentOptions';
import { useSbpDefaultPayment } from '@/site/shared/lib/sbpDefaultPayment';
import { trackCheckoutStep } from '@/site/shared/analytics/checkoutSteps';

export default function FormOrder({
  cityName,
  isCartPage = false,
}: {
  cityName: string;
  isCartPage?: boolean;
}) {
  const pending = useCartStore((state) => state.pendingCatalogItems);
  const mobile = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );
  if (pending)
    return (
      <CheckoutLayout mobile={mobile} asPage={isCartPage}>
        <CartCatalogRetry />
      </CheckoutLayout>
    );
  return (
    <OrderFields
      cityName={cityName}
      isCartPage={isCartPage}
      isMobileOrder={mobile}
    />
  );
}

function OrderFields({
  cityName,
  isCartPage,
  isMobileOrder,
}: {
  cityName: string;
  isCartPage: boolean;
  isMobileOrder: boolean;
}) {
  // Скрипт формы оплаты начинаем загружать при открытии оформления, а не после «Оплатить».
  useEffect(() => {
    preloadYooMoneyCheckoutWidget();
  }, []);

  const router = useRouter();

  const { promo, setPromo } = usePromoInput();
  const [list, setList] = useState<CheckoutChoice[]>([]);
  const [pointStatus, loadPointList] = useCartStore((state) => [
    state.pointListLoadState,
    state.loadPointList,
  ]);
  const [nameList, setNameList] = useState('');
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);

  const type_pred = [
    { name: 'В ближайшее время', id: -1 },
    { name: 'Запланировать дату и время', id: 1 },
  ];

  const mobileField = useCartStore((state) =>
    state.openMenuCart ? state.nameList : null
  );

  const [openModalAddr, userInfo, getUserInfo] = useProfileStore((state) => [
    state.openModalAddr,
    state.userInfo,
    state.getUserInfo,
  ]);

  const [
    setActiveModalCityList,
    setActiveModalAlert,
    token,
    isAuth,
    setActiveModalAuth,
  ] = useHeaderStoreNew((state) => [
    state?.setActiveModalCityList,
    state?.setActiveModalAlert,
    state?.token,
    state?.isAuth,
    state?.setActiveModalAuth,
  ]);
  const [thisCityList, thisCity, thisCityRu] = useCitiesStore((state) => [
    state.thisCityList,
    state.thisCity,
    state.thisCityRu,
  ]);

  const [
    setActiveModalBasket,
    items,
    itemsCount,
    itemsOffDops,
    dopListCart,
    allPrice,
    getInfoPromo,
    checkPromo,
    setActiveMenuCart,
    pointList,
    getMySavedAddr,
    addrList,
    orderPic,
    orderAddr,
    setAddrDiv,
    setPoint,
    dateTimeOrder,
    setDataTimeOrder,
    setActiveDataTimePicker,
    typePay,
    setTypePay,
    changeComment,
    comment,
    typeOrder,
    setTypeOrder,
    sdacha,
    setSdacha,
    check_need_dops,
    free_drive,
    setMailForm,
    openMailForm,
  ] = useCartStore((state) => [
    state.setActiveModalBasket,
    state.items,
    state.itemsCount,
    state.itemsOffDops,
    state.dopListCart,
    state.allPrice,
    state.getInfoPromo,
    state.checkPromo,
    state.setActiveMenuCart,
    state.pointList,
    state.getMySavedAddr,
    state.addrList,
    state.orderPic,
    state.orderAddr,
    state.setAddrDiv,
    state.setPoint,
    state.dateTimeOrder,
    state.setDataTimeOrder,
    state.setActiveDataTimePicker,
    state.typePay,
    state.setTypePay,
    state.changeComment,
    state.comment,
    state.typeOrder,
    state.setTypeOrder,
    state.sdacha,
    state.setSdacha,
    state.check_need_dops,
    state.free_drive,
    state.setMailForm,
    state.openMailForm,
  ]);
  const [continueCheckoutAfterEmail, setContinueCheckoutAfterEmail] =
    useCartStore((state) => [
      state.continueCheckoutAfterEmail,
      state.setContinueCheckoutAfterEmail,
    ]);

  const { submit, promoDialog } = useCheckedOrder(token, thisCity);
  const { paymentOptions, paymentLabel } = cartPaymentOptions({
    typeOrder,
    userId: userInfo?.id,
    policy: userInfo?.checkout_policy,
    schedule: dateTimeOrder,
  });
  useSbpDefaultPayment({
    typeOrder,
    typePay,
    setTypePay,
    userId: userInfo?.id,
    email: userInfo?.mail,
    available: paymentOptions.some((option) => option.id === 'sbp'),
    token,
    pointId: orderAddr?.point_id,
  });
  const trackStep = (step: 'opened' | 'stopped', reason?: string): void =>
    void trackCheckoutStep(step, {
      token,
      city: thisCity ?? cityName,
      typeOrder,
      payment: typePay?.id,
      reason,
    });
  const openedCity = useRef<string>(null);
  const hasItems = Boolean(items?.length);
  const onCheckoutOpened = useEffectEvent(() => trackStep('opened'));
  useEffect(() => {
    if (!thisCity || !hasItems) {
      openedCity.current = null;
      return;
    }
    if (openedCity.current === thisCity) return;
    openedCity.current = thisCity;
    onCheckoutOpened();
  }, [thisCity, hasItems]);

  // При смене раскладки кнопка десктопного меню исчезает.
  if (isMobileOrder && anchorEl) setAnchorEl(null);

  useEffect(() => {
    if (thisCity) {
      getMySavedAddr(thisCity);
    }
  }, [thisCity, token, getMySavedAddr]);

  // После ручной очистки не подставляем комментарий заново для того же адреса.
  const prefillComment = useEffectEvent((value: string) => {
    if (!comment) changeComment(value);
  });
  useEffect(() => {
    if (orderAddr?.comment) prefillComment(orderAddr.comment);
  }, [orderAddr?.id, orderAddr?.comment]);

  useEffect(() => {
    check_need_dops();
  }, [check_need_dops]);

  useEffect(() => {
    if (token && thisCity) {
      getUserInfo('profile', thisCity, token);
    }
  }, [token, thisCity, getUserInfo]);

  const resumeCheckout = useEffectEvent(create_order);
  useEffect(() => {
    if (!continueCheckoutAfterEmail || openMailForm) return;
    // Другой экземпляр формы или повторный эффект уже мог обработать сохранение.
    if (!useCartStore.getState().continueCheckoutAfterEmail) return;
    setContinueCheckoutAfterEmail(false);
    if (isValidEmail(userInfo?.mail)) void resumeCheckout();
  }, [
    continueCheckoutAfterEmail,
    openMailForm,
    userInfo?.mail,
    setContinueCheckoutAfterEmail,
  ]);

  const requestAuth = () => {
    setActiveModalBasket(false);
    setActiveModalAuth(true);
  };

  const openMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    nameList: string
  ) => {
    if (
      isAuth !== 'auth' &&
      ['point', 'addr', 'pay', 'message'].includes(nameList)
    ) {
      requestAuth();
      return;
    }
    setNameList(nameList);

    if (nameList === 'city') {
      if (isMobileOrder) {
        setActiveModalCityList(true);
      } else {
        setList(thisCityList);
        setAnchorEl(event.currentTarget);
      }
    }

    if (nameList === 'point') {
      if (isMobileOrder) {
        setActiveMenuCart(true, nameList);
      } else {
        if (isCartPage && pointStatus !== 'loading') loadPointList();

        setAnchorEl(event.currentTarget);
      }
    }

    if (nameList === 'addr') {
      if (isMobileOrder) {
        setActiveMenuCart(true, nameList);
      } else {
        setAnchorEl(event.currentTarget);

        const saved = (addrList ?? []).filter(
          (item) => item.name !== 'Добавить новый адрес'
        );
        setList([...saved, { name: 'Добавить новый адрес' }]);
      }
    }

    if (nameList === 'time') {
      const point_id =
        typeOrder == 'pic'
          ? orderPic
            ? orderPic.id
            : undefined
          : orderAddr?.point_id;

      if (point_id) {
        if (isMobileOrder) {
          setActiveMenuCart(true, nameList);
        } else {
          setAnchorEl(event.currentTarget);
          setList(type_pred);
        }
      } else {
        setActiveModalAlert(
          true,
          'Необходимо выбрать ' +
            (typeOrder == 'pic' ? 'Кафе' : 'Адрес доставки'),
          false
        );
      }
    }

    if (nameList === 'pay') {
      if (isMobileOrder) {
        setActiveMenuCart(true, nameList);
      } else {
        setAnchorEl(event.currentTarget);
      }
    }

    if (nameList === 'message') {
      setActiveMenuCart(true, nameList);
    }
  };

  const chooseItem = async (item: CheckoutChoice) => {
    if (nameList === 'city') {
      if (await switchCity(item, router)) setAnchorEl(null);
      return;
    }

    if (nameList === 'point' && isPickupPoint(item)) {
      setPoint(item);
      setAnchorEl(null);
    }

    if (nameList === 'addr') {
      setAnchorEl(null);
      if (item.name === 'Добавить новый адрес') {
        openModalAddr(0, thisCity ?? cityName);
        setAddrDiv(null);
      } else {
        setAddrDiv(item);
      }
    }

    if (nameList === 'time') {
      setAnchorEl(null);
      if (item.name === 'В ближайшее время') {
        setDataTimeOrder(item);
      } else {
        setActiveDataTimePicker(true);
      }
    }
  };

  async function create_order() {
    //token, typeOrder, city_id, point_id, addr, typePay, dateTimeOrder, comment, sdacha, promoName

    if (isAuth !== 'auth') {
      trackStep('stopped', 'auth');
      requestAuth();
      return;
    }

    if (!thisCity || !thisCityRu) {
      trackStep('stopped', 'city');
      setActiveModalAlert(true, 'Необходимо выбрать город', false);
      return;
    }

    if (typeOrder == 'pic') {
      if (!orderPic) {
        trackStep('stopped', 'cafe');
        setActiveModalAlert(true, 'Необходимо выбрать Кафе', false);
        return;
      }
    }

    if (typeOrder == 'dev') {
      if (!hasDeliveryCoordinates(orderAddr)) {
        trackStep('stopped', 'address');
        setAddrDiv(null);
        setActiveModalAlert(
          true,
          'Не удалось определить адрес доставки. Пожалуйста, выберите адрес из списка ещё раз.',
          false
        );
        return;
      }
    }

    // Вкладка могла оставаться открытой до следующего дня без перерисовки.
    const error = scheduleError(dateTimeOrder);
    if (error) {
      trackStep('stopped', 'time');
      setActiveModalAlert(true, error, false);
      return;
    }

    if (!typePay || !paymentOptions.some((item) => item.id === typePay.id)) {
      trackStep('stopped', 'payment');
      setActiveModalAlert(true, 'Необходимо выбрать способ оплаты', false);
      return;
    }

    if (!items.length && !itemsOffDops.length) {
      trackStep('stopped', 'empty');
      setActiveModalAlert(true, 'Необходимо добавить товар в корзину', false);
      return;
    }

    if (
      ['online', 'pay_page', 'sbp'].includes(typePay.id) &&
      !isValidEmail(userInfo?.mail)
    ) {
      trackStep('stopped', 'email');
      setContinueCheckoutAfterEmail(true);
      setMailForm(true);
      return;
    }

    const hasRolly = items.some((item) =>
      [4, 10, 13, 12, 9].includes(Number(item.cat_id))
    );

    const hasSticks = items.some((item) => Number(item.item_id) === 17);
    const hasSoySauce = items.some((item) => Number(item.item_id) === 19);

    // true, если НЕТ одновременно обоих (хотя бы одного нет)
    const missingExtras = !hasSticks || !hasSoySauce;

    await submit(promo.trim(), hasRolly && missingExtras);
  }

  const handleComment = (event: string) => {
    if (isAuth !== 'auth') {
      requestAuth();
    } else {
      changeComment(event);
    }
  };

  const {
    fullPrice,
    delivery,
    total,
    discounted: hasDiscount,
  } = checkoutAmounts({
    itemsOffDops,
    dopListCart,
    allPrice,
    checkPromo,
    free_drive,
    typeOrder,
    typePay,
    orderAddr,
  });

  const now = orderCityTime();
  const timeError = scheduleError(dateTimeOrder, now);

  let text_dev =
    'Уважаемые клиенты, на сайте указано приблизительное время готовности заказа и доставки. В зависимости от ситуации на дорогах время доставки может быть увеличено. Благодарим за понимание!';

  if ([4, 5, 7, 8].includes(Number(orderAddr?.point_id))) {
    text_dev =
      'Уважаемые клиенты! Из-за перебоев в работе мобильного интернета возможны задержки в доставке заказов. Благодарим за понимание.';
  }

  const pickup = typeOrder === 'pic';
  const showItems = isCartPage || isMobileOrder;
  const discounted = showItems && hasDiscount;
  const contents = (
    <CartItems
      mobile={isMobileOrder}
      asPage
      onReturn={() => router.push(`/${cityName}`)}
    />
  );
  const activeMenu = isMobileOrder ? mobileField : anchorEl ? nameList : null;
  const field = activeMenu ? checkoutFields[activeMenu] : undefined;
  const options =
    field === 'cafe'
      ? (pointList ?? []).filter((point) => point.name_ru === thisCityRu)
      : (list ?? []);
  const selected = options.findIndex((item) => {
    if (field === 'city') return item.name === thisCityRu;
    if (field === 'address') return orderAddr && item.id === orderAddr.id;
    if (field === 'cafe') return orderPic && item.id === orderPic.id;
    return item.name === dateTimeOrder?.name;
  });
  const time =
    dateTimeOrder && dateTimeOrder.name !== type_pred[0].name
      ? dateTimeOrder.text + ' к ' + dateTimeOrder.name
      : type_pred[0].name;
  return (
    <>
      <CheckoutLayout mobile={isMobileOrder} asPage={isCartPage}>
        <CheckoutFormFields
          mobile={isMobileOrder}
          guest={isAuth !== 'auth'}
          pickup={pickup}
          city={thisCityRu}
          address={orderAddr?.name}
          addressName={orderAddr?.addr_name}
          cafe={orderPic ? orderPic.name : undefined}
          comment={comment || ''}
          time={timeError ? 'Выберите время' : time}
          timeError={timeError}
          payment={paymentOptions.find((item) => item.id === typePay?.id)?.name}
          cash={typePay?.id === 'cash'}
          change={String(sdacha ?? '')}
          active={field}
          onOpen={(key, event) => {
            const name = Object.keys(checkoutFields).find(
              (name) => checkoutFields[name] === key
            );
            if (name) openMenu(event, name);
          }}
          onPickup={setTypeOrder}
          onChange={setSdacha}
          onComment={handleComment}
        />
        {isMobileOrder ? contents : <div className="basketLine" />}
        {isCartPage && !isMobileOrder && (
          <div className="cart-page-items">{contents}</div>
        )}
        <CheckoutTotals
          mobile={isMobileOrder}
          pickup={pickup}
          delivery={delivery}
          count={itemsCount}
          discounted={discounted}
          amount={showItems ? fullPrice + delivery : total}
          promo={
            showItems && (
              <PromoField
                mobile={isMobileOrder}
                code={promo}
                onChange={setPromo}
                onApply={() => getInfoPromo(promo, thisCity)}
                offline={checkPromo?.reason === 'unavailable'}
                onRemove={
                  checkPromo?.st || promo
                    ? () => {
                        setPromo('');
                        getInfoPromo('', thisCity);
                      }
                    : undefined
                }
                applied={checkPromo?.st}
                invalid={checkPromo?.st === false}
                message={checkPromo?.text}
                amount={discounted ? total : undefined}
              />
            )
          }
          notice={
            pickup
              ? now.hours >= 21
                ? 'Заказы на самовывоз выдаются до 22:00'
                : ''
              : text_dev
          }
          onCheck={() => create_order()}
        />
      </CheckoutLayout>
      {promoDialog}
      {!isMobileOrder && anchorEl && field && (
        <CheckoutMenu
          mobile={false}
          className={roboto.variable}
          field={field}
          anchor={anchorEl}
          loading={field === 'cafe' && pointStatus === 'loading'}
          onRetry={
            field === 'cafe' && pointStatus === 'error'
              ? () => loadPointList()
              : undefined
          }
          options={
            field === 'payment'
              ? paymentOptions.map((item) => ({
                  name: item.id,
                  label: paymentLabel(item),
                }))
              : options.map((item, index) =>
                  checkoutOption(item, index, nameList)
                )
          }
          selected={
            field === 'payment' ? (typePay?.id ?? '') : String(selected)
          }
          onSelect={(key) => {
            if (field === 'payment') {
              const method = paymentOptions.find((item) => item.id === key);
              if (!method) return;
              setTypePay(method);
              setAnchorEl(null);
            } else {
              void chooseItem(options[Number(key)]);
            }
          }}
          onClose={() => {
            setAnchorEl(null);
            setList([]);
          }}
        />
      )}
    </>
  );
}
