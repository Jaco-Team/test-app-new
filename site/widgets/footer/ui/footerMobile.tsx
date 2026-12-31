import type { CartState } from '@/site/entities/session/model/cart';
import { cartTotal } from '@/site/entities/session/model/cartTotals';
import { useEffect, type ComponentProps } from 'react';
import { FooterContent } from '@stories/widgets/footer/ui/FooterContent';
import {
  useCartStore,
  useHomeStore,
  useProfileStore,
} from '@/site/entities/session';
import { getHolidayHoursHeight } from '@/site/shared/lib/holidayHours';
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

function syncCategoryPosition() {
  const { cat_position, setMenuCatPosition } = useHomeStore.getState();
  const catalogScroll = window.scrollY - getHolidayHoursHeight();
  if (!cat_position && catalogScroll > 220) setMenuCatPosition(true);
  if (cat_position && catalogScroll < 180) setMenuCatPosition(false);
}

export default function FooterMobile(
  props: ComponentProps<typeof FooterContent>
) {
  const home = props.page === 'home';
  const label = useCartStore((state) => (home ? cartLabel(state) : undefined));
  const offset = useHomeStore((state) =>
    state.isOpenFilter ? state.transition_menu_mobile : '3.4188034188034vw'
  );

  useEffect(() => {
    syncCategoryPosition();
    window.addEventListener('scroll', syncCategoryPosition, { passive: true });
    return () => window.removeEventListener('scroll', syncCategoryPosition);
  }, []);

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
