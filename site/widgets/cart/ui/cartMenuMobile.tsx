import { CheckoutMenu } from '@stories/features/checkout/ui/home-fields/CheckoutMenu';
import { lazy, useEffect } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import { cartPaymentOptions } from '@/site/shared/lib/cartPaymentOptions';

import {
  useCartStore,
  useCitiesStore,
  useProfileStore,
} from '@/site/entities/session';

import { SiteStyles } from '@/site/shared/ui/SiteStyles';
import { useFirstOpen } from '@/site/shared/lib/useFirstOpen';

import {
  checkoutFields,
  checkoutOption,
  isPickupPoint,
  type CheckoutChoice,
} from '../model/checkoutOptions';
import { roboto } from '@/site/shared/ui/Font';

const type_pred = [
  { name: 'В ближайшее время', id: -1 },
  { name: 'Запланировать дату и время', id: 1 },
];

const AddressModalMobile = lazy(
  () => import('@/site/features/address/ui/modalAddressMobile')
);
const GetAddressMobile = lazy(
  () => import('@/site/features/address/ui/modalGetAddressMobile')
);

export default function CartMenuMobile({ cityName }: { cityName: string }) {
  const [pointListLoadState, loadPointList] = useCartStore((state) => [
    state.pointListLoadState,
    state.loadPointList,
  ]);

  const [thisCityRu, thisCity] = useCitiesStore((state) => [
    state.thisCityRu,
    state.thisCity,
  ]);

  const [
    openMenuCart,
    setActiveMenuCart,
    nameList,
    setActiveDataTimePicker,
    setActiveCartMap,
    pointList,
    addrList,
    orderPic,
    orderAddr,
    setAddrDiv,
    setPoint,
    setTypePay,
    comment,
    changeComment,
    typeOrder,
    getMapCart,
    setDataTimeOrder,
    getMySavedAddr,
  ] = useCartStore((state) => [
    state.openMenuCart,
    state.setActiveMenuCart,
    state.nameList,
    state.setActiveDataTimePicker,
    state.setActiveCartMap,
    state.pointList,
    state.addrList,
    state.orderPic,
    state.orderAddr,
    state.setAddrDiv,
    state.setPoint,
    state.setTypePay,
    state.comment,
    state.changeComment,
    state.typeOrder,
    state.getMapCart,
    state.setDataTimeOrder,
    state.getMySavedAddr,
  ]);

  const [setActiveAddressModal, userInfo] = useProfileStore((state) => [
    state.setActiveAddressModal,
    state.userInfo,
  ]);

  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.mobileMax}px)`);
  const showAddress = useFirstOpen(
    useProfileStore(
      (state) => state.openModalAddress || state.openModalGetAddress
    )
  );
  const { paymentOptions, paymentLabel } = cartPaymentOptions({
    typeOrder,
    userId: userInfo?.id,
  });
  const typePay = useCartStore((state) => state.typePay);

  useEffect(() => {
    if (!mobile && openMenuCart) {
      setActiveMenuCart(false, null);
    }
  }, [mobile, openMenuCart, nameList, setActiveMenuCart]);

  useEffect(() => {
    if (openMenuCart && nameList === 'point') getMapCart('contacts', cityName);
  }, [openMenuCart, nameList, cityName, getMapCart]);

  const chooseMenuItem = (item: CheckoutChoice) => {
    if (
      nameList === 'point' &&
      item.name !== 'Выбрать на карте' &&
      isPickupPoint(item)
    ) {
      setActiveMenuCart(false, null);
      setPoint(item);
    }

    if (nameList === 'point' && item.name === 'Выбрать на карте') {
      setActiveCartMap(true);
      setActiveMenuCart(false, null);
    }

    if (nameList === 'addr' && item.name !== 'Выбрать на карте') {
      setActiveMenuCart(false, nameList);
      setAddrDiv(item);
    }

    if (nameList === 'addr' && item.name === 'Выбрать на карте') {
      setAddrDiv(null);
      setActiveMenuCart(false, null);
      setActiveAddressModal(true, 0, cityName);
    }

    if (nameList === 'time' && item.name === 'Запланировать дату и время') {
      setActiveMenuCart(false, null);
      setActiveDataTimePicker(true);
    }

    if (nameList === 'time' && item.name !== 'Запланировать дату и время') {
      setDataTimeOrder(item);
      setActiveMenuCart(false, null);
    }
  };

  const needAddresses = openMenuCart && nameList === 'addr' && !addrList.length;
  useEffect(() => {
    if (thisCity && needAddresses) void getMySavedAddr(thisCity);
  }, [needAddresses, thisCity, getMySavedAddr]);

  if (nameList === 'pay') {
    if (!mobile || !openMenuCart) return null;
    return (
      <CheckoutMenu
        mobile
        className={roboto.variable}
        field="payment"
        options={paymentOptions.map((item) => ({
          name: item.id,
          label: paymentLabel(item),
        }))}
        selected={typePay?.id ?? ''}
        onSelect={(id) => {
          const method = paymentOptions.find((item) => item.id === id);
          if (!method) return;
          setActiveMenuCart(false, null);
          setTypePay(method);
        }}
        onClose={() => setActiveMenuCart(false, null)}
      />
    );
  }

  const point = nameList === 'point';
  let list: CheckoutChoice[] = [];
  let id: CheckoutChoice['id'];
  if (point) {
    list = (Array.isArray(pointList) ? pointList : []).filter(
      (item) => item.name_ru === thisCityRu
    );
    list.push({ name: 'Выбрать на карте', id: list.length + 1 });
    id = orderPic ? orderPic.id : undefined;
  } else if (nameList === 'addr') {
    list = (addrList ?? []).filter(
      (item) => item.name !== 'Добавить новый адрес'
    );
    id = orderAddr?.id;
  } else if (nameList === 'time') {
    list = type_pred;
  }
  const selected =
    nameList === 'message'
      ? comment
      : String(list.findIndex((item) => item.id === id));
  return (
    <>
      {mobile && openMenuCart && nameList && checkoutFields[nameList] && (
        <CheckoutMenu
          mobile
          className={roboto.variable}
          field={checkoutFields[nameList]}
          options={list.map((item, index) =>
            checkoutOption(item, index, nameList)
          )}
          selected={selected}
          onComment={changeComment}
          loading={point && pointListLoadState === 'loading'}
          onRetry={
            point && pointListLoadState === 'error'
              ? () => loadPointList()
              : undefined
          }
          onSelect={(key) =>
            chooseMenuItem(
              key === 'Добавить новый адрес'
                ? { name: 'Выбрать на карте' }
                : list[Number(key)]
            )
          }
          onClose={() => setActiveMenuCart(false, null)}
        />
      )}
      {mobile && showAddress && (
        <SiteStyles group="profile">
          <AddressModalMobile city={cityName} />
          <GetAddressMobile />
        </SiteStyles>
      )}
    </>
  );
}
