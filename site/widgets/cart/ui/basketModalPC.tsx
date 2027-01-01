import FormOrder from '@/site/widgets/cart/ui/formOrder';
import CheckoutDialogs from './CheckoutDialogs';

import { useCartStore } from '@/site/entities/session';

import { CheckoutDialog } from '@/storefront/widgets/cart/ui/basket/BasketView';
import { roboto } from '@/storefront/shared/ui/Font';

export default function BasketModalPC({
  cityName,
  isCartPage,
}: {
  cityName: string;
  isCartPage?: boolean;
}) {
  const [setActiveModalBasket, openModalBasket] = useCartStore((state) => [
    state.setActiveModalBasket,
    state.openModalBasket,
  ]);

  return (
    <>
      <CheckoutDialog
        open={openModalBasket}
        mobile={false}
        className={roboto.variable}
        onClose={() => setActiveModalBasket(false)}
      >
        <FormOrder cityName={cityName} />
      </CheckoutDialog>

      {!isCartPage && <CheckoutDialogs cityName={cityName} />}
    </>
  );
}
