import { useEffect } from 'react';
import { FooterContent } from '@stories/widgets/footer/ui/FooterContent';
import { useCartStore, useHomeStore, useProfileStore } from '@/components/store';
import { getHolidayHoursHeight } from '@/utils/holidayHours';
import ModalOrderMobile from '@/modules/profile/zakazy/mobile/modalOrderMobile';
import { reachGoal } from '@/utils/metrika';

const priceFormatter = new Intl.NumberFormat('ru-RU');

function subtotal(items) {
  return items.reduce((sum, item) => sum + parseInt(item.count, 10) * parseInt(item.one_price, 10), 0);
}

function cartLabel({ itemsCount, itemsOffDops, dopListCart, checkPromo, allPrice }) {
  if (!itemsCount) return;
  const promoPrice = checkPromo?.st && itemsOffDops.length ? allPrice : null;
  const total = promoPrice ?? (subtotal(itemsOffDops) + subtotal(dopListCart));
  return `${priceFormatter.format(total)} ₽`;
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

export default function FooterMobile(props) {
  const home = props.page === 'home';
  const label = useCartStore((state) => home ? cartLabel(state) : undefined);
  const offset = useHomeStore((state) => state.isOpenFilter ? state.transition_menu_mobile : '3.4188034188034vw');

  useEffect(() => {
    syncCategoryPosition();
    window.addEventListener('scroll', syncCategoryPosition, { passive: true });
    return () => window.removeEventListener('scroll', syncCategoryPosition);
  }, []);

  return (
    <>
      <FooterContent {...props} filterOffset={home ? offset : undefined}
        cartHref={`${props.base}/cart`} cartLabel={label} onCartOpen={openCart} />
      <ModalOrderMobile />
    </>
  );
}
