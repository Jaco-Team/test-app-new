import { basketAmounts } from '@/storefront/entities/cart';
import { usePromoInput } from '../model/usePromoInput';

import {
  useHeaderStoreNew,
  useCartStore,
  useCitiesStore,
} from '@/site/entities/session';

import CartItems from '@/site/widgets/cart/ui/CartItems';
import CartCatalogRetry from './CartCatalogRetry';
import { roboto } from '@/storefront/shared/ui/Font';
import { BasketSummary } from '@/storefront/widgets/cart/ui/basket/BasketView';
import { PromoField } from '@/storefront/widgets/cart/ui/basket/PromoField';
import { reachGoal } from '@/site/shared/analytics/metrika';

export default function BasketPC() {
  const { promo, setPromo } = usePromoInput();
  const anchorEl =
    typeof document !== 'undefined'
      ? document.getElementById('headerNew')
      : null;

  const [thisCity] = useCitiesStore((state) => [state.thisCity]);
  const pending = useCartStore((state) => state.pendingCatalogItems);
  const [
    getInfoPromo,
    checkPromo,
    allPrice,
    itemsCount,
    setActiveModalBasket,
    itemsOffDops,
    dopListCart,
  ] = useCartStore((state) => [
    state.getInfoPromo,
    state.checkPromo,
    state.allPrice,
    state.itemsCount,
    state.setActiveModalBasket,
    state.itemsOffDops,
    state.dopListCart,
  ]);
  const [openBasket, setActiveBasket] = useHeaderStoreNew((state) => [
    state?.openBasket,
    state?.setActiveBasket,
  ]);

  const { fullPrice: amount, discounted } = basketAmounts({
    itemsOffDops,
    dopListCart,
    allPrice,
    checkPromo,
  });

  function openBasketModal() {
    setActiveModalBasket(true);
    setActiveBasket(false);
    reachGoal('open_basket');
  }

  return (
    <>
      <BasketSummary
        open={openBasket}
        anchor={anchorEl}
        className={roboto.variable}
        count={pending ? 0 : itemsCount}
        amount={pending ? 0 : amount}
        discounted={!pending && discounted}
        onCheckout={openBasketModal}
        onClose={() => setActiveBasket(false)}
        promo={
          pending ? null : (
            <PromoField
              code={promo}
              onChange={setPromo}
              onApply={() => getInfoPromo(promo, thisCity)}
              onRemove={
                checkPromo?.st || promo
                  ? () => {
                      setPromo('');
                      getInfoPromo('', thisCity);
                    }
                  : undefined
              }
              offline={checkPromo?.reason === 'unavailable'}
              applied={checkPromo?.st}
              invalid={checkPromo?.st === false}
              message={checkPromo?.text}
              amount={discounted ? allPrice : undefined}
            />
          )
        }
      >
        {pending ? (
          <CartCatalogRetry />
        ) : (
          <CartItems onReturn={() => setActiveBasket(false)} />
        )}
      </BasketSummary>
      {openBasket && <div className="blockShadowBasket" />}
    </>
  );
}
