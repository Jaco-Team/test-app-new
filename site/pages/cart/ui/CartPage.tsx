import type { SitePage } from '@/site/shared/model/siteTypes';
import { memo } from 'react';
import Meta from '@/site/shared/ui/Meta';
import FormOrder from '@/site/widgets/cart/ui/formOrder';
import CartMenuMobile from '@/site/widgets/cart/ui/cartMenuMobile';
import dynamic from 'next/dynamic';
import { useCartStore } from '@/site/entities/session';
import { SiteStyles } from '@/site/shared/ui/SiteStyles';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import CheckoutDialogs from '@/site/widgets/cart/ui/CheckoutDialogs';

const CartMapPoints = dynamic(
  () => import('@/site/widgets/cart/ui/cartMapPoints'),
  { ssr: false }
);

export default memo(function CartPage({
  page,
  cityName,
}: {
  page: SitePage;
  cityName: string;
}) {
  const showMap = useCartStore((state) => state.openMapPoints);
  const hydrated = useHydrated();
  return (
    <Meta
      title={page?.title ?? ''}
      description={page?.description ?? ''}
      robots="noindex, nofollow"
    >
      <FormOrder cityName={cityName} isCartPage />
      <CartMenuMobile cityName={cityName} />
      {showMap && <CartMapPoints />}
      {hydrated && (
        <SiteStyles group="cart">
          <CheckoutDialogs cityName={cityName} isCartPage />
        </SiteStyles>
      )}
    </Meta>
  );
});
