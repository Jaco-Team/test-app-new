import type { CartState } from '@/site/entities/session/types';
import { cartTotal } from '@/storefront/entities/cart';
import type { ComponentProps } from 'react';
import { FooterContent } from '@/storefront/widgets/footer/ui/FooterContent';
import {
  useCartStore,
  useHomeStore,
  useProfileStore,
} from '@/site/entities/session';
import { reachGoal } from '@/site/shared/analytics/metrika';

const priceFormatter = new Intl.NumberFormat('ru-RU');

function cartLabel(state: CartState) {
  if (!state.itemsCount) return;
  return `${priceFormatter.format(cartTotal(state))} ₽`;
}

function openCart() {
  useProfileStore.getState().saveUserActions('open_card', '', 0);
  reachGoal('open_basket');
}

export default function FooterMobile(
  props: ComponentProps<typeof FooterContent>
) {
  const home = props.page === 'home';
  const label = useCartStore((state) => (home ? cartLabel(state) : undefined));
  const offset = useHomeStore((state) =>
    state.isOpenFilter ? state.transition_menu_mobile : '3.4188034188034vw'
  );

  return (
    <FooterContent
      {...props}
      filterOffset={home ? offset : undefined}
      cartHref={`${props.base}/cart`}
      cartLabel={label}
      onCartOpen={openCart}
    />
  );
}
