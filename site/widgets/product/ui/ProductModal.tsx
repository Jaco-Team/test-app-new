import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useCitiesStore, useHomeStore } from '@/site/entities/session';

const ProductDetails = dynamic(() => import('./ProductDetails'), {
  ssr: false,
});

// Карточку открывают и из боковой корзины на страницах без каталога.
export default function ProductModal() {
  const router = useRouter();
  const product = useHomeStore((state) =>
    state.isOpenModal ? state.openItem : null
  );
  const roll = useHomeStore((state) =>
    state.openItemCard ? state.item_card : null
  );

  useEffect(() => {
    const onRouteChange = (url: string) => {
      const target = new URL(url, location.href);
      if (
        target.pathname !== location.pathname ||
        !target.searchParams.has('item')
      ) {
        useHomeStore.getState().resetProductDialogs();
      }
    };
    const onPopState = ({ state }: PopStateEvent) => {
      const home = useHomeStore.getState();
      const slug = new URLSearchParams(location.search).get('item');
      if (!slug) {
        home.resetProductDialogs();
      } else if (slug === home.openItem?.link) {
        home.closeItemModal();
      } else if (state?.item_id && slug !== home.item_card?.link) {
        const nested =
          state.parent_id &&
          String(state.parent_id) === String(home.openItem?.id);
        const city = useCitiesStore.getState().thisCity;
        if (city)
          home.getItem('home', city, state.item_id, nested ? 'set' : undefined);
      }
    };
    router.events.on('routeChangeStart', onRouteChange);
    window.addEventListener('popstate', onPopState);
    return () => {
      router.events.off('routeChangeStart', onRouteChange);
      window.removeEventListener('popstate', onPopState);
    };
  }, [router.events]);

  if (!product) return null;
  return (
    <>
      <ProductDetails key={product.id} item={product} />
      {roll && <ProductDetails key={`roll-${roll.id}`} item={roll} nested />}
    </>
  );
}
