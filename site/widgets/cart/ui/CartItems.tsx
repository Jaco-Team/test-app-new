import type { Product } from '@/site/entities/session/model/contracts';
import { useMemo } from 'react';

import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useHomeStore,
} from '@/site/entities/session';

import RowPC from '@/site/widgets/cart/ui/rowPC';
import {
  BasketContents,
  EmptyBasket,
} from '@stories/widgets/cart/ui/basket/BasketContents';
import RecommendationMobileList from '@/site/features/recommendations/ui/recommendationMobileList';
import CartRecommendations from '@/site/features/recommendations/ui/cartRecommendations';
import { notifyRecommendationAdded } from '@/site/shared/lib/recommendationFeedback';
import {
  getCartExtraGroups,
  getExtraCount,
  getExtraItemId,
} from '@/site/shared/lib/cartExtras';

export default function CartItems({
  mobile = false,
  asPage = false,
  onReturn,
}: {
  mobile?: boolean;
  asPage?: boolean;
  onReturn: () => void;
}) {
  const [items, itemsCount, itemsOffDops, dopListCart] = useCartStore(
    (state) => [
      state.items,
      state.itemsCount,
      state.itemsOffDops,
      state.dopListCart,
    ]
  );
  const [thisCity] = useCitiesStore((state) => [state.thisCity]);
  const [openBasket, setActiveBasket] = useHeaderStoreNew((state) => [
    state?.openBasket,
    state?.setActiveBasket,
  ]);
  const [getItem] = useHomeStore((state) => [state.getItem]);

  const [plus, minus] = useCartStore((state) => [state.plus, state.minus]);
  const cartExtraGroups = useMemo(
    () => getCartExtraGroups(dopListCart),
    [dopListCart]
  );
  const getSauceCount = (item: Product) =>
    getExtraCount(items, getExtraItemId(item));
  const addSauce = (item: Product) => {
    const id = getExtraItemId(item);
    const before = getExtraCount(useCartStore.getState().items, id);
    plus(id);
    if (getExtraCount(useCartStore.getState().items, id) > before) {
      notifyRecommendationAdded();
    }
  };
  const removeSauce = (item: Product) => minus(getExtraItemId(item));
  const openCartItem = (item: Product) => {
    const id = getExtraItemId(item);
    if (!thisCity || !id) return;
    if (!asPage) setActiveBasket?.(false);
    getItem?.('home', thisCity, id, undefined, { forgetCurrentItem: true });
  };

  return (
    <BasketContents
      mobile={mobile}
      empty={
        !mobile &&
        !itemsCount && <EmptyBasket focus={!asPage} onReturn={onReturn} />
      }
      main={itemsOffDops.map((item, index) => (
        <RowPC
          mobile={mobile}
          key={item.item_id + '-' + index}
          count={item.count ?? 0}
          item={item}
          last={index === itemsOffDops.length - 1}
        />
      ))}
      utensils={cartExtraGroups.utensils.map((item, index, list) => (
        <RowPC
          mobile={mobile}
          key={item.item_id}
          count={item.count ?? 0}
          item={item}
          last={!mobile && index === list.length - 1}
        />
      ))}
    >
      {cartExtraGroups.sauces.length ? (
        <div
          className={mobile ? undefined : 'basketRecommendations'}
          style={mobile ? { display: 'contents' } : undefined}
        >
          <RecommendationMobileList
            recommendations={cartExtraGroups.sauces}
            limit={cartExtraGroups.sauces.length}
            title="Добавим соусы и приправы?"
            variant="cart"
            requiresRecommendationsEnabled={false}
            onOpen={openCartItem}
            onAdd={addSauce}
            onRemove={removeSauce}
            getCount={getSauceCount}
          />
        </div>
      ) : null}

      {thisCity && (mobile || (!asPage && openBasket)) && (
        <CartRecommendations
          city={thisCity}
          onOpen={openCartItem}
          className={mobile ? undefined : 'basketRecommendations'}
        />
      )}
    </BasketContents>
  );
}
