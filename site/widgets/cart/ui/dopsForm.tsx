import {
  useCartStore,
  useHeaderStoreNew,
  useCitiesStore,
} from '@/site/entities/session';
import { BasketExtras } from '@/storefront/widgets/cart/ui/basket/BasketView';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { roboto } from '@/storefront/shared/ui/Font';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import RowPC from './rowPC';
import { useCheckedOrder } from './useCheckedOrder';

export default function DopsForm() {
  const isMobileDops = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );
  const token = useHeaderStoreNew((state) => state.token);
  const city = useCitiesStore((state) => state.thisCity);
  const [open, setDopsForm, items, promo] = useCartStore((state) => [
    state.openDopsForm,
    state.setDopsForm,
    state.dopListCart,
    state.promoInfo?.promo_name ?? state.checkPromo?.code ?? '',
  ]);
  const { submit, promoDialog } = useCheckedOrder(token, city, true);

  return (
    <>
      <BasketExtras
        mobile={isMobileDops}
        open={open}
        className={roboto.variable}
        onClose={() => setDopsForm(false)}
        onOpen={() => setDopsForm(true)}
        onContinue={() => submit(promo, false)}
      >
        {items.map((item, index) => (
          <RowPC
            key={item.item_id}
            mobile={isMobileDops}
            count={item.count ?? 0}
            item={item}
            last={index === items.length - 1}
          />
        ))}
      </BasketExtras>
      {promoDialog}
    </>
  );
}
