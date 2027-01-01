import type { StoreApi } from 'zustand';
import { clearPendingSbpOrder } from '@/site/shared/lib/sbpPayment';
import {
  clearCardCheckoutRequest,
  readCardCheckoutRequest,
} from '@/site/shared/lib/cardCheckout';
import type { HeaderState } from './header';
import type { CitiesState } from './cities';
import type { CartState } from './cart';
import type { ProfileState } from './profile';
import type { FooterState } from './footer';

interface Session {
  header: StoreApi<HeaderState>;
  cities: StoreApi<CitiesState>;
  cart: StoreApi<CartState>;
  profile: Pick<StoreApi<ProfileState>, 'getState'>;
  footer: Pick<StoreApi<FooterState>, 'getState'>;
}

// Истечение токена при первом открытии и выход из уже загруженного аккаунта
// проходят один путь. Данные прежнего покупателя не восстанавливаются при входе.
export function leaveAccount(
  header: Session['header'],
  cart: Session['cart'],
  profile: Session['profile'],
  token: string
) {
  cart.getState().resetCheckoutSession(token);
  header.setState({
    openModalSelectAddress: false,
    chooseAddrStreet: [],
    openBasket: false,
    isShowLoad: false,
  });
  cart.getState().resetPaidConfirmation();
  clearPendingSbpOrder();
  cart.setState({ pendingSbpOrder: null });
  profile.getState().resetProfileSession();
}

export function observeSession({
  header,
  cities,
  cart,
  profile,
  footer,
}: Session) {
  const stopAccount = header.subscribe((state, previous) => {
    if (previous.token && state.token !== previous.token)
      leaveAccount(header, cart, profile, previous.token);
  });

  const stopCity = cities.subscribe((state, previous) => {
    if (state.thisCity === previous.thisCity) return;
    footer.getState().activateCity(state.thisCity);
    // На холодном старте нужно восстановить оформление из хранилища.
    if (!previous.thisCity) return;
    cart.getState().resetCheckoutSession();
    cart.getState().pausePaidConfirmation();
    profile.getState().resetProfileSession();
  });

  const stopPayment = cart.subscribe((state, previous) => {
    if (
      state.paidConfirmationState === previous.paidConfirmationState ||
      !['confirmed', 'canceled'].includes(state.paidConfirmationState)
    )
      return;
    const token = header.getState().token;
    const request = readCardCheckoutRequest(token);
    if (
      request?.reference &&
      request.reference.orderId === state.pendingPaidOrder?.orderId &&
      request.reference.pointId === state.pendingPaidOrder?.pointId
    )
      clearCardCheckoutRequest(token);
  });

  return () => {
    stopAccount();
    stopCity();
    stopPayment();
  };
}
