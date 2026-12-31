import { useState } from 'react';
import { sampleGroups } from '@stories/entities/product/model/fixtures';
import {
  addressLabel,
  demoAddresses,
  newAddress,
} from '@stories/entities/profile/model/demo';
import { AuthDialog } from '@stories/features/auth/ui/auth-modal/AuthDialog';
import {
  initialCheckout,
  type CheckoutValues,
} from '@stories/features/checkout/ui/home-fields/CheckoutFields';
import {
  BasketPanel,
  type BasketPanelProps,
} from '@stories/widgets/cart/ui/basket/BasketPanel';
import type { Counts } from '@stories/widgets/cart/model/summary';
import { useBasket } from '@stories/widgets/cart/model/useBasket';

const products = sampleGroups.flatMap((group) => group.items);
const city = 'Тольятти';
const [home, office] = demoAddresses(city);
const unknown = {
  ...newAddress(city),
  id: 3,
  name: 'Другой адрес',
  street: 'ул. Ленина, 90',
};
export const delivery: CheckoutValues = {
  ...initialCheckout,
  address: addressLabel(home),
  addressId: home.id,
  payment: 'Наличными курьеру',
  comment: 'Позвонить по прибытии',
};
export const pickup: CheckoutValues = {
  ...initialCheckout,
  pickup: true,
  payment: 'В кафе',
  cafe: 'Ленинградская 47',
};
export const zones: BasketPanelProps['deliveryZones'] = {
  [home.id]: { fee: 149, threshold: 1000, warning: true },
  [office.id]: { fee: 0, threshold: 0 },
  [unknown.id]: null,
};

export type BasketCase = Pick<
  BasketPanelProps,
  | 'initialStep'
  | 'deliveryZones'
  | 'promoPreview'
  | 'reviewState'
  | 'fieldPreview'
> & {
  group: string;
  label: string;
  counts?: Counts;
  guest?: boolean;
  promo?: string;
  fields?: CheckoutValues;
  expired?: boolean;
  email?: string;
};

export function BasketExample({
  example,
  close,
}: {
  example: BasketCase;
  close: () => void;
}) {
  const {
    counts = { '135': 1 },
    guest,
    promo,
    fields,
    expired,
    email = 'anna@example.com',
  } = example;
  const [selected, setCity] = useState(city);
  const [login, setLogin] = useState(false);
  const [authenticated, signIn] = useState(!guest);
  const [mail, saveMail] = useState(email);
  const [addresses, setAddresses] = useState([home, office, unknown]);
  const { cart, changeQuantity, applyPromo } = useBasket(
    products,
    counts,
    selected,
    promo
  );
  return (
    <>
      <BasketPanel
        open
        onClose={close}
        authenticated={authenticated}
        onRequestAuth={() => setLogin(true)}
        initialStep={example.initialStep}
        deliveryZones={example.deliveryZones}
        fieldPreview={example.fieldPreview}
        promoPreview={example.promoPreview}
        reviewState={example.reviewState}
        city={selected}
        onCityChange={(name) => {
          setCity(name);
          setAddresses(demoAddresses(name));
        }}
        email={mail}
        onEmailChange={saveMail}
        cart={cart}
        onQuantityChange={changeQuantity}
        onApplyPromo={applyPromo}
        addresses={addresses}
        onAddressesChange={setAddresses}
        draft={fields ? { fields, expired } : undefined}
      />
      {login && (
        <AuthDialog
          city={selected}
          onClose={() => setLogin(false)}
          onComplete={() => {
            signIn(true);
            setLogin(false);
          }}
        />
      )}
    </>
  );
}
