import { useEffect } from 'react';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import { useRouter } from 'next/router';
import { clearHomeCategorySelectionOnNavigation } from '@/site/shared/lib/earlyCategoryClick';

export function useCategoryClickReady() {
  const router = useRouter();
  useEffect(() => {
    router.events.on(
      'routeChangeStart',
      clearHomeCategorySelectionOnNavigation
    );
    return () =>
      router.events.off(
        'routeChangeStart',
        clearHomeCategorySelectionOnNavigation
      );
  }, [router.events]);
  return useHydrated();
}
